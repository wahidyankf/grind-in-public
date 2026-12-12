"""Route tests for sessions, refresh, logout, and the store, run against fakes."""

from functools import partial

import pytest
from fastapi import Request
from fastapi.testclient import TestClient

from edutech_be.adapters.inbound.routes import get_store
from edutech_be.adapters.outbound.sql_store import open_sql_auth_store
from edutech_be.main import create_app
from tests.doubles.fake_database import FakeConnection, FakeEngine
from tests.doubles.ports import ManualClock, ports_with_clock
from tests.route_support import NOW, SETTINGS, register_and_login


# @scenario specs/apps/edutech/be/behaviours/session.feature: The current user is returned for a valid access token
def test_me_returns_the_current_user(client: TestClient) -> None:
    """GET /auth/me returns the signed-in user."""
    tokens = register_and_login(client)

    response = client.get(
        "/auth/me", headers={"Authorization": f"Bearer {tokens['access_token']}"}
    )

    assert response.status_code == 200
    assert response.json()["email"] == "a@example.com"
    assert set(response.json()) == {"id", "email"}


# @scenario specs/apps/edutech/be/behaviours/session.feature: A missing or invalid access token is refused with a bearer challenge
@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer an-invalid-token"}])
def test_me_without_a_valid_access_token_is_401_with_bearer_challenge(
    client: TestClient, headers: dict[str, str]
) -> None:
    """A missing or invalid access token gets 401 with a Bearer challenge."""
    register_and_login(client)

    response = client.get("/auth/me", headers=headers)

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"


# @scenario specs/apps/edutech/be/behaviours/session.feature: A refresh token cannot be used as an access token
def test_me_with_refresh_token_is_401(client: TestClient) -> None:
    """A refresh token cannot be used on GET /auth/me."""
    tokens = register_and_login(client)

    response = client.get(
        "/auth/me", headers={"Authorization": f"Bearer {tokens['refresh_token']}"}
    )

    assert response.status_code == 401


# @scenario specs/apps/edutech/be/behaviours/session.feature: An access token stops working after its lifetime
def test_access_token_stops_working_after_its_lifetime(
    client: TestClient, clock: ManualClock
) -> None:
    """An access token is refused once its lifetime has passed."""
    tokens = register_and_login(client)
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}
    assert client.get("/auth/me", headers=headers).status_code == 200

    clock.advance(900)

    assert client.get("/auth/me", headers=headers).status_code == 401


# @scenario specs/apps/edutech/be/behaviours/session.feature: A refresh token yields a new access token
def test_refresh_returns_a_new_access_token(client: TestClient) -> None:
    """Refresh returns a new access token."""
    tokens = register_and_login(client)

    response = client.post(
        "/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )

    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"
    assert response.json()["expires_in"] == 900
    assert "refresh_token" not in response.json()
    new_headers = {"Authorization": f"Bearer {response.json()['access_token']}"}
    assert client.get("/auth/me", headers=new_headers).status_code == 200


# @scenario specs/apps/edutech/be/behaviours/session.feature: A bad, expired or access-type token is refused at refresh
def test_refresh_with_unknown_token_is_401(client: TestClient) -> None:
    """An unknown refresh token returns 401."""
    register_and_login(client)

    response = client.post("/auth/refresh", json={"refresh_token": "nope"})

    assert response.status_code == 401


def test_refresh_with_expired_refresh_token_is_401(
    client: TestClient, clock: ManualClock
) -> None:
    """An expired refresh token returns 401."""
    tokens = register_and_login(client)

    clock.advance(604800)

    response = client.post(
        "/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )
    assert response.status_code == 401


def test_refresh_with_access_token_is_401(client: TestClient) -> None:
    """An access token cannot be used to refresh."""
    tokens = register_and_login(client)

    response = client.post(
        "/auth/refresh", json={"refresh_token": tokens["access_token"]}
    )

    assert response.status_code == 401


# @scenario specs/apps/edutech/be/behaviours/session.feature: Logging out revokes both tokens
def test_logout_returns_204_and_revokes_the_tokens(client: TestClient) -> None:
    """Logout returns 204 and revokes both tokens."""
    tokens = register_and_login(client)
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}

    response = client.post(
        "/auth/logout", headers=headers, json={"refresh_token": tokens["refresh_token"]}
    )

    assert response.status_code == 204
    assert client.get("/auth/me", headers=headers).status_code == 401
    assert (
        client.post(
            "/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
        ).status_code
        == 401
    )


# @scenario specs/apps/edutech/be/behaviours/session.feature: Logging out revokes both tokens
def test_logout_with_another_users_refresh_token_is_401(client: TestClient) -> None:
    """Logout with another user's refresh token returns 401."""
    alice = register_and_login(client)
    client.post(
        "/auth/register",
        json={"email": "bob@example.com", "password": "another password"},
    )
    bob = client.post(
        "/auth/login", json={"email": "bob@example.com", "password": "another password"}
    ).json()

    response = client.post(
        "/auth/logout",
        headers={"Authorization": f"Bearer {alice['access_token']}"},
        json={"refresh_token": bob["refresh_token"]},
    )

    assert response.status_code == 401


def test_get_store_opens_one_transaction_per_request_and_commits_it() -> None:
    """get_store opens one transaction per request and commits it."""
    engine = FakeEngine(FakeConnection())
    app = create_app(SETTINGS, ports_with_clock(ManualClock(NOW)))
    app.state.open_auth_store = partial(open_sql_auth_store, engine)

    generator = get_store(Request({"type": "http", "app": app}))
    store = next(generator)

    assert store.find_user_by_email("a@example.com") is None
    assert engine.transactions_committed == 0
    next(generator, None)
    assert engine.transactions_committed == 1
