from collections.abc import Callable
from contextlib import AbstractContextManager
from typing import Any, Protocol

from sqlalchemy import create_engine

from edutech_be.config import Settings


class DatabaseEngine(Protocol):
    """The part of SQLAlchemy's Engine the app uses, so unit tests can pass a double."""

    def begin(self) -> AbstractContextManager[Any]: ...

    def dispose(self) -> None: ...


def create_db_engine(
    settings: Settings,
    engine_factory: Callable[..., DatabaseEngine] = create_engine,
) -> DatabaseEngine:
    # pool_pre_ping drops dead connections, such as after the container restarts.
    return engine_factory(settings.database_url, pool_pre_ping=True)
