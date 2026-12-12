"""Composition root: builds the app and wires the real adapters into it."""

from collections.abc import AsyncGenerator, Callable
from contextlib import AbstractContextManager, asynccontextmanager
from datetime import UTC, datetime
from functools import partial
from typing import Any
from uuid import uuid4

from fastapi import FastAPI

from edutech_be.adapters.inbound.routes import router
from edutech_be.adapters.outbound.argon2_passwords import hash_password, verify_password
from edutech_be.adapters.outbound.common_passwords import load_common_passwords
from edutech_be.adapters.outbound.db import create_db_engine
from edutech_be.adapters.outbound.sql_store import open_sql_auth_store
from edutech_be.adapters.outbound.tokens import generate_token, hash_token
from edutech_be.application.auth import AuthPorts, TokenLifetimes
from edutech_be.application.ports import AuthStore, DatabaseEngine
from edutech_be.config import Settings, settings_from_environment

EngineFactory = Callable[[Settings], DatabaseEngine]


def engine_from_settings(settings: Settings) -> DatabaseEngine:
    """Build the database engine for the settings URL."""
    return create_db_engine(settings.database_url)


_HTTP_METHODS = frozenset(
    {"get", "post", "put", "delete", "patch", "options", "head", "trace"}
)


class _ContractApp(FastAPI):
    """The app, serving the published OpenAPI document."""

    def openapi(self) -> dict[str, Any]:
        """Return the generated document with no operation descriptions.

        FastAPI copies each handler docstring into its operation. The contract
        has none, so the docstrings stay in routes.py, out of the document.
        """
        document = super().openapi()
        for path_item in document.get("paths", {}).values():
            for method in _HTTP_METHODS.intersection(path_item):
                path_item[method].pop("description", None)
        return document


def create_app(
    settings: Settings,
    ports: AuthPorts,
    engine_factory: EngineFactory = engine_from_settings,
) -> FastAPI:
    """Build the app with the given settings, ports, and engine factory."""

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncGenerator[None]:
        app.state.engine = engine_factory(settings)
        yield
        app.state.engine.dispose()

    # Routes are defined in adapters/inbound/routes.py. This file only builds the app.
    app = _ContractApp(title="edutech-be", lifespan=lifespan)
    app.state.settings = settings
    app.state.token_lifetimes = TokenLifetimes(
        access_token_ttl_seconds=settings.access_token_ttl_seconds,
        refresh_token_ttl_seconds=settings.refresh_token_ttl_seconds,
    )
    app.state.ports = ports

    def open_auth_store() -> AbstractContextManager[AuthStore]:
        # Reads the engine at call time, because the lifespan creates it after startup.
        return open_sql_auth_store(app.state.engine)

    app.state.open_auth_store = open_auth_store
    app.include_router(router)
    return app


def system_ports(common_passwords: frozenset[str]) -> AuthPorts:
    """Return the auth ports wired to the real clock, ids, and hashes."""
    # These are references to the real clock and random sources. Only a call uses them.
    return AuthPorts(
        now=partial(datetime.now, UTC),
        new_id=uuid4,
        new_token=generate_token,
        hash_password=hash_password,
        verify_password=verify_password,
        hash_token=hash_token,
        common_passwords=common_passwords,
    )


def create_default_app(
    load_settings: Callable[[], Settings] = settings_from_environment,
    load_passwords: Callable[[], frozenset[str]] = load_common_passwords,
) -> FastAPI:
    """Build the app for uvicorn factory mode from the environment."""
    # uvicorn runs this with --factory, so importing the module reads no environment.
    return create_app(load_settings(), system_ports(load_passwords()))
