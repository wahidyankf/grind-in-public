from collections.abc import Callable
from contextlib import AbstractContextManager
from typing import Any, Protocol

from sqlalchemy import create_engine


class DatabaseEngine(Protocol):
    """The part of SQLAlchemy's Engine the app uses, so unit tests can pass a double."""

    def begin(self) -> AbstractContextManager[Any]: ...

    def dispose(self) -> None: ...


def create_db_engine(
    database_url: str,
    engine_factory: Callable[..., DatabaseEngine] = create_engine,
) -> DatabaseEngine:
    # pool_pre_ping drops dead connections, such as after the container restarts.
    return engine_factory(database_url, pool_pre_ping=True)
