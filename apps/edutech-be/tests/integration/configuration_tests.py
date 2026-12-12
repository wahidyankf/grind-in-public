"""Integration tests for the settings that reach the running app."""

from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection, select

from edutech_be.adapters.inbound.routes import get_store
from edutech_be.adapters.outbound.db import create_db_engine
from edutech_be.adapters.outbound.sql_store import SqlAuthStore, auth_tokens, users
from edutech_be.application.auth import AuthPorts
from edutech_be.config import DEFAULT_DATABASE_URL, build_settings
from edutech_be.main import create_app
from tests.doubles.ports import ManualClock

pytestmark = pytest.mark.integration


# @scenario specs/apps/edutech/be/behaviours/configuration.feature: The database URL defaults to the local compose database and is set by DATABASE_URL
def test_the_database_url_defaults_and_is_set_by_database_url() -> None:
    """DATABASE_URL defaults to the compose database and can be set."""
    assert build_settings({}).database_url == DEFAULT_DATABASE_URL
    given = "postgresql+psycopg://u:p@db:5432/other"

    engine = create_db_engine(build_settings({"DATABASE_URL": given}).database_url)

    assert engine.url.render_as_string(hide_password=False) == given
    engine.dispose()


# @scenario specs/apps/edutech/be/behaviours/configuration.feature: Token lifetimes default to 15 minutes and 7 days and are set by environment variables
def test_token_lifetimes_set_by_environment_shape_the_issued_tokens(
    connection: Connection, ports: AuthPorts, clock: ManualClock
) -> None:
    """Environment lifetimes shape the tokens the app issues."""
    settings = build_settings(
        {"ACCESS_TOKEN_TTL_SECONDS": "60", "REFRESH_TOKEN_TTL_SECONDS": "3600"}
    )
    app = create_app(settings, ports)
    app.dependency_overrides[get_store] = lambda: SqlAuthStore(connection)
    client = TestClient(app)
    # A fresh email gives this test its own user, even if e2e left rows behind.
    email = f"{uuid4().hex}@example.com"
    password = "correct horse battery"
    client.post("/auth/register", json={"email": email, "password": password})

    response = client.post("/auth/login", json={"email": email, "password": password})

    assert response.status_code == 200
    assert response.json()["expires_in"] == 60
    # expires_at comes from the test clock, so measure the lifetime from that clock.
    # Filter by this test's user, not by time: database and process clocks differ.
    user_id = connection.execute(
        select(users.c.id).where(users.c.email == email)
    ).scalar_one()
    rows = connection.execute(
        select(auth_tokens.c.kind, auth_tokens.c.expires_at).where(
            auth_tokens.c.user_id == user_id
        )
    ).all()
    lifetimes = {
        kind: (expires - clock.current).total_seconds() for kind, expires in rows
    }
    assert lifetimes == {"access": 60, "refresh": 3600}
