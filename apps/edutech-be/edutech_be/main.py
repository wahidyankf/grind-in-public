"""Composition root: builds the app and wires the real adapters into it."""

import inspect
from collections.abc import AsyncGenerator, Callable, Iterable
from contextlib import AbstractContextManager, asynccontextmanager
from datetime import UTC, datetime
from functools import partial
from typing import Any
from uuid import uuid4

from fastapi import FastAPI
from fastapi.routing import APIRoute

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


def drop_docstring_descriptions(
    document: dict[str, Any], routes: Iterable[object]
) -> None:
    """Remove each operation description that FastAPI copied from a handler docstring.

    An explicit description=... on a route is not a docstring, so it stays.
    """
    paths = document.get("paths", {})
    for route in routes:
        if not isinstance(route, APIRoute):
            continue
        # FastAPI's text for a route with no description=..., from fastapi/routing.py.
        docstring = (
            inspect.cleandoc(route.endpoint.__doc__ or "").split("\f")[0].strip()
        )
        operations = paths.get(route.path_format, {})
        for method in route.methods or set():
            operation = operations.get(method.lower(), {})
            if operation.get("description") == docstring:
                operation.pop("description", None)


class _ContractApp(FastAPI):
    """The app, serving the published OpenAPI document."""

    def openapi(self) -> dict[str, Any]:
        """Return the generated document without the docstring-derived descriptions.

        The contract has none of them, so the docstrings stay in routes.py, out
        of the document.
        """
        document = super().openapi()
        drop_docstring_descriptions(document, router.routes)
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
