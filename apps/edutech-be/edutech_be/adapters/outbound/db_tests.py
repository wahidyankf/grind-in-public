"""Tests for building the database engine."""

from edutech_be.adapters.outbound.db import create_db_engine
from edutech_be.config import build_settings
from tests.doubles.fake_database import FakeConnection, FakeEngine


def test_engine_is_built_from_the_settings_url_with_pool_pre_ping() -> None:
    """The engine uses the settings URL and enables pool pre-ping."""
    calls: list[tuple[str, dict[str, object]]] = []

    def record_engine(url: str, **options: object) -> FakeEngine:
        calls.append((url, options))
        return FakeEngine(FakeConnection())

    settings = build_settings({"DATABASE_URL": "postgresql+psycopg://u:p@h:5432/d"})

    engine = create_db_engine(settings.database_url, record_engine)

    assert calls == [("postgresql+psycopg://u:p@h:5432/d", {"pool_pre_ping": True})]
    assert isinstance(engine, FakeEngine)
