"""Database engine construction and the engine protocol the app uses."""

from collections.abc import Callable
from contextlib import AbstractContextManager
from typing import Any, Protocol, overload

from sqlalchemy import Engine, create_engine


class DatabaseEngine(Protocol):
    """The part of SQLAlchemy's Engine the app uses, so unit tests can pass a double."""

    def begin(self) -> AbstractContextManager[Any]:
        """Open a connection in a transaction for the block."""
        ...

    def dispose(self) -> None:
        """Release the engine's connections."""
        ...


@overload
def create_db_engine(database_url: str) -> Engine: ...


@overload
def create_db_engine[EngineT: DatabaseEngine](
    database_url: str, engine_factory: Callable[..., EngineT]
) -> EngineT: ...


def create_db_engine(
    database_url: str,
    engine_factory: Callable[..., DatabaseEngine] = create_engine,
) -> DatabaseEngine:
    """Build the SQLAlchemy engine for the database URL, with pool pre-ping."""
    # pool_pre_ping drops dead connections, such as after the container restarts.
    return engine_factory(database_url, pool_pre_ping=True)
