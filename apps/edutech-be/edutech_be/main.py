from collections.abc import AsyncGenerator, Callable
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from functools import partial
from uuid import uuid4

from fastapi import FastAPI

from edutech_be.auth import AuthPorts
from edutech_be.config import Settings, settings_from_environment
from edutech_be.db import DatabaseEngine, create_db_engine
from edutech_be.passwords import load_common_passwords
from edutech_be.routes import router
from edutech_be.tokens import generate_token

EngineFactory = Callable[[Settings], DatabaseEngine]


def create_app(
    settings: Settings,
    ports: AuthPorts,
    engine_factory: EngineFactory = create_db_engine,
) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncGenerator[None]:
        app.state.engine = engine_factory(settings)
        yield
        app.state.engine.dispose()

    # Routes are defined in routes.py. This file only builds the app.
    app = FastAPI(title="edutech-be", lifespan=lifespan)
    app.state.settings = settings
    app.state.ports = ports
    app.include_router(router)
    return app


def system_ports(common_passwords: frozenset[str]) -> AuthPorts:
    # These are references to the real clock and random sources. Only a call uses them.
    return AuthPorts(
        now=partial(datetime.now, UTC),
        new_id=uuid4,
        new_token=generate_token,
        common_passwords=common_passwords,
    )


def create_default_app(
    load_settings: Callable[[], Settings] = settings_from_environment,
    load_passwords: Callable[[], frozenset[str]] = load_common_passwords,
) -> FastAPI:
    # uvicorn runs this with --factory, so importing the module reads no environment.
    return create_app(load_settings(), system_ports(load_passwords()))
