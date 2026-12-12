"""Fixtures for the integration tests: one rolled-back transaction per test."""

from collections.abc import Iterator
from dataclasses import replace
from datetime import UTC, datetime

import pytest
from alembic import command
from fastapi.testclient import TestClient
from sqlalchemy import Connection

from edutech_be.adapters.inbound.routes import get_store
from edutech_be.adapters.outbound.common_passwords import load_common_passwords
from edutech_be.adapters.outbound.db import create_db_engine
from edutech_be.adapters.outbound.migrations import alembic_config
from edutech_be.adapters.outbound.sql_store import SqlAuthStore
from edutech_be.application.auth import AuthPorts
from edutech_be.config import build_settings, settings_from_environment
from edutech_be.main import create_app, system_ports
from tests.doubles.ports import ManualClock


@pytest.fixture
def connection() -> Iterator[Connection]:
    """Open a connection with one transaction that is rolled back."""
    # Each test runs in one transaction that is rolled back, so no rows are left behind.
    command.upgrade(alembic_config(), "head")
    engine = create_db_engine(settings_from_environment().database_url)
    with engine.connect() as connection:
        transaction = connection.begin()
        yield connection
        transaction.rollback()
    engine.dispose()


@pytest.fixture
def clock() -> ManualClock:
    """A manual clock starting at the current UTC time."""
    return ManualClock(datetime.now(UTC))


@pytest.fixture
def ports(clock: ManualClock) -> AuthPorts:
    """Auth ports with real id, token, and hashing sources and the test clock."""
    # The real id, token, and password sources. Only the clock is moved by the test.
    return replace(system_ports(load_common_passwords()), now=clock)


@pytest.fixture
def client(connection: Connection, ports: AuthPorts) -> Iterator[TestClient]:
    """A test client for the app, wired to the test transaction."""
    app = create_app(build_settings({}), ports)
    app.dependency_overrides[get_store] = lambda: SqlAuthStore(connection)
    yield TestClient(app)
    app.dependency_overrides.clear()
