"""Fixtures for the route tests: a fixed clock, a fake store, and a client."""

import pytest
from fastapi.testclient import TestClient

from edutech_be.adapters.inbound.routes import get_store
from edutech_be.main import create_app
from tests.doubles.fake_database import FakeConnection, FakeEngine
from tests.doubles.fake_store import FakeAuthStore
from tests.doubles.ports import ManualClock, ports_with_clock
from tests.route_support import COMMON, NOW, SETTINGS


@pytest.fixture
def clock() -> ManualClock:
    """A manual clock fixed at NOW for each test."""
    return ManualClock(NOW)


@pytest.fixture
def store() -> FakeAuthStore:
    """An empty in-memory auth store."""
    return FakeAuthStore()


@pytest.fixture
def client(clock: ManualClock, store: FakeAuthStore) -> TestClient:
    """A test client for an app wired to the fakes."""
    app = create_app(
        SETTINGS,
        ports_with_clock(clock, COMMON),
        engine_factory=lambda _: FakeEngine(FakeConnection()),
    )
    app.dependency_overrides[get_store] = lambda: store
    return TestClient(app)
