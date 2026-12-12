"""Unit tests for the composition root."""

from datetime import UTC, datetime
from pathlib import Path

from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from edutech_be.adapters.outbound.sql_store import SqlAuthStore
from edutech_be.config import Settings, build_settings
from edutech_be.main import (
    create_app,
    create_default_app,
    drop_docstring_descriptions,
    engine_from_settings,
    system_ports,
)
from tests.doubles.fake_database import FakeConnection, FakeEngine
from tests.doubles.ports import ManualClock, ports_with_clock

NOW = datetime(2026, 10, 15, 12, 0, tzinfo=UTC)

# The OpenAPI document that the API has published. Changing it is a deliberate contract change.
CONTRACT_PATH = (
    Path(__file__).resolve().parents[1] / "tests" / "contracts" / "openapi.json"
)

# Every HTTP route the API serves. Add a route here when you add it to routes.py.
EXPECTED_ROUTES = {
    ("post", "/auth/register"),
    ("post", "/auth/login"),
    ("post", "/auth/refresh"),
    ("post", "/auth/logout"),
    ("get", "/auth/me"),
    ("get", "/health"),
}


def test_app_serves_exactly_the_expected_routes() -> None:
    """The app serves exactly the documented routes."""
    app = create_app(
        build_settings({}),
        ports_with_clock(ManualClock(NOW)),
        engine_factory=lambda _: FakeEngine(FakeConnection()),
    )

    paths = app.openapi()["paths"]

    served = {
        (method, path) for path, operations in paths.items() for method in operations
    }
    assert served == EXPECTED_ROUTES


def test_openapi_document_matches_the_published_contract() -> None:
    """GET /openapi.json serves the document in tests/contracts/openapi.json, byte for byte."""
    app = create_app(
        build_settings({}),
        ports_with_clock(ManualClock(NOW)),
        engine_factory=lambda _: FakeEngine(FakeConnection()),
    )

    served = TestClient(app).get("/openapi.json").content

    assert served == CONTRACT_PATH.read_bytes()


def test_only_docstring_descriptions_are_dropped() -> None:
    """An explicit route description stays, and a copy of a docstring is removed."""
    probe = APIRouter()

    @probe.get("/documented")
    def documented() -> dict[str, str]:
        """Text from the docstring."""
        return {}

    @probe.get("/explicit", description="Explicit text.")
    def explicit() -> dict[str, str]:
        """Text from the docstring."""
        return {}

    app = FastAPI()
    app.include_router(probe)
    document = app.openapi()

    drop_docstring_descriptions(document, probe.routes)

    assert "description" not in document["paths"]["/documented"]["get"]
    assert document["paths"]["/explicit"]["get"]["description"] == "Explicit text."


def test_lifespan_opens_the_engine_for_the_settings_and_disposes_it_on_shutdown() -> (
    None
):
    """The lifespan creates the engine on startup and disposes it on shutdown."""
    engines: list[FakeEngine] = []
    urls: list[str] = []

    def factory(settings: Settings) -> FakeEngine:
        urls.append(settings.database_url)
        engine = FakeEngine(FakeConnection())
        engines.append(engine)
        return engine

    settings = build_settings(
        {"DATABASE_URL": "postgresql+psycopg://u:p@db:5432/other"}
    )
    app = create_app(settings, ports_with_clock(ManualClock(NOW)), factory)

    with TestClient(app) as client:
        assert client.get("/health").status_code == 200
        assert app.state.engine is engines[0]

    assert urls == ["postgresql+psycopg://u:p@db:5432/other"]
    assert engines[0].disposed


def test_default_app_takes_its_settings_and_common_passwords_from_the_loaders() -> None:
    """The default app takes its settings and passwords from the loaders."""
    app = create_default_app(
        load_settings=lambda: build_settings({"ACCESS_TOKEN_TTL_SECONDS": "60"}),
        load_passwords=lambda: frozenset({"password"}),
    )

    assert app.state.settings.access_token_ttl_seconds == 60
    assert app.state.ports.common_passwords == frozenset({"password"})


def test_system_ports_carries_the_given_common_passwords() -> None:
    """system_ports carries the common passwords it is given."""
    ports = system_ports(frozenset({"password"}))

    assert ports.common_passwords == frozenset({"password"})


def test_default_engine_factory_builds_an_engine_from_the_database_url() -> None:
    """The default engine factory builds an engine from the database URL."""
    engine = engine_from_settings(
        build_settings({"DATABASE_URL": "postgresql+psycopg://u:p@db:5432/other"})
    )
    try:
        assert isinstance(engine, Engine)
        assert engine.url.database == "other"
    finally:
        engine.dispose()


def test_open_auth_store_commits_one_transaction_for_the_block() -> None:
    """open_auth_store commits one transaction for the whole block."""
    engine = FakeEngine(FakeConnection())
    app = create_app(
        build_settings({}),
        ports_with_clock(ManualClock(NOW)),
        lambda _: engine,
    )

    with TestClient(app), app.state.open_auth_store() as store:
        assert isinstance(store, SqlAuthStore)

    assert engine.transactions_committed == 1
