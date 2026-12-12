"""Database engine construction and the engine protocol the app uses."""

from collections.abc import Callable
from typing import overload

from sqlalchemy import Engine, create_engine

from edutech_be.application.ports import DatabaseEngine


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
