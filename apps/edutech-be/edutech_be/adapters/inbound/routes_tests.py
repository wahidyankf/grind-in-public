"""Route tests for the auth API, run against fakes with no database."""

from datetime import UTC, datetime
from functools import partial

import pytest
from fastapi import Request
from fastapi.testclient import TestClient

from edutech_be.adapters.inbound.routes import get_store
from edutech_be.adapters.outbound.sql_store import open_sql_auth_store
from edutech_be.config import Settings, build_settings
from edutech_be.main import create_app
from tests.doubles.fake_database import FakeConnection, FakeEngine
from tests.doubles.fake_store import FakeAuthStore
from tests.doubles.ports import ManualClock, ports_with_clock

NOW = datetime(2026, 10, 15, 12, 0, tzinfo=UTC)
PASSWORD = "correct horse"
# "password" is in the common list, so the weak-password outline can use it.
COMMON = frozenset({"password"})
# The defaults: 900 seconds for access tokens, 604800 seconds for refresh tokens.
SETTINGS: Settings = build_settings({})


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


def _register(client: TestClient, email: str = "a@example.com") -> None:
    client.post("/auth/register", json={"email": email, "password": PASSWORD})


def _register_and_login(client: TestClient) -> dict[str, str]:
    _register(client)
    response = client.post(
        "/auth/login", json={"email": "a@example.com", "password": PASSWORD}
    )
    return response.json()


# @scenario specs/apps/edutech/be/behaviours/health.feature: Health check answers ok
def test_health_returns_ok(client: TestClient) -> None:
    """GET /health answers 200 with status ok."""
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


# @scenario specs/apps/edutech/be/behaviours/register.feature: Registering a new user returns 201 with the normalized email
def test_register_returns_201_with_normalized_email(client: TestClient) -> None:
    """Registering returns 201 with the normalized email."""
    response = client.post(
        "/auth/register", json={"email": " A@Example.com ", "password": PASSWORD}
    )

    assert response.status_code == 201
    assert response.json() == {"email": "a@example.com"}


# @scenario specs/apps/edutech/be/behaviours/register.feature: Registering a taken email returns 409
def test_register_with_taken_email_is_409(client: TestClient) -> None:
    """Registering an email that is already in use returns 409."""
    _register(client)

    response = client.post(
        "/auth/register",
        json={"email": "A@example.com", "password": "another long passphrase"},
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "Email is already registered"}
    login = client.post(
        "/auth/login", json={"email": "a@example.com", "password": PASSWORD}
    )
    assert login.status_code == 200


# @scenario specs/apps/edutech/be/behaviours/register.feature: Registering with a weak password returns 422
@pytest.mark.parametrize("password", ["abcdefg", "a" * 65, "PASSWORD"])
def test_register_with_weak_password_is_422(client: TestClient, password: str) -> None:
    """A password the policy rejects returns 422."""
    response = client.post(
        "/auth/register", json={"email": "a@example.com", "password": password}
    )

    assert response.status_code == 422
    assert response.json() == {
        "detail": "Password must be 8 to 64 characters and not a common password"
    }


# @scenario specs/apps/edutech/be/behaviours/register.feature: Registering with a malformed email returns 422
def test_register_with_bad_email_is_422(client: TestClient) -> None:
    """A malformed email returns 422."""
    response = client.post(
        "/auth/register", json={"email": "not-an-email", "password": PASSWORD}
    )

    assert response.status_code == 422
    assert response.json() == {"detail": "Invalid email"}


# @scenario specs/apps/edutech/be/behaviours/register.feature: A password of exactly 8 or 64 characters is accepted
@pytest.mark.parametrize("password", ["abcdefgh", "a" * 64])
def test_register_accepts_passwords_of_8_and_64_characters(
    client: TestClient, password: str
) -> None:
    """Passwords of 8 and 64 characters are accepted."""
    response = client.post(
        "/auth/register", json={"email": "a@example.com", "password": password}
    )

    assert response.status_code == 201
    assert response.json() == {"email": "a@example.com"}


# @scenario specs/apps/edutech/be/behaviours/login.feature: Logging in returns bearer tokens and an expiry
def test_login_returns_bearer_tokens_and_expiry(client: TestClient) -> None:
    """Login returns both tokens and the access token expiry."""
    tokens = _register_and_login(client)

    assert tokens["token_type"] == "bearer"
    assert tokens["expires_in"] == 900
    assert tokens["access_token"] and tokens["refresh_token"]  # noqa: PT018 one contract, kept as one assert


# @scenario specs/apps/edutech/be/behaviours/login.feature: Every login failure returns the same 401
@pytest.mark.parametrize(
    ("email", "password"),
    [
        ("a@example.com", "wrong password here"),
        ("nobody@example.com", PASSWORD),
        ("not-an-email", PASSWORD),
    ],
)
def test_login_failures_return_the_same_401(
    client: TestClient, email: str, password: str
) -> None:
    """Every login failure returns the same 401 response."""
    _register(client)

    response = client.post("/auth/login", json={"email": email, "password": password})

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid email or password"}
    assert response.headers["WWW-Authenticate"] == "Bearer"


# @scenario specs/apps/edutech/be/behaviours/session.feature: The current user is returned for a valid access token
def test_me_returns_the_current_user(client: TestClient) -> None:
    """GET /auth/me returns the signed-in user."""
    tokens = _register_and_login(client)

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
    _register_and_login(client)

    response = client.get("/auth/me", headers=headers)

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"


# @scenario specs/apps/edutech/be/behaviours/session.feature: A refresh token cannot be used as an access token
def test_me_with_refresh_token_is_401(client: TestClient) -> None:
    """A refresh token cannot be used on GET /auth/me."""
    tokens = _register_and_login(client)

    response = client.get(
        "/auth/me", headers={"Authorization": f"Bearer {tokens['refresh_token']}"}
    )

    assert response.status_code == 401


# @scenario specs/apps/edutech/be/behaviours/session.feature: An access token stops working after its lifetime
def test_access_token_stops_working_after_its_lifetime(
    client: TestClient, clock: ManualClock
) -> None:
    """An access token is refused once its lifetime has passed."""
    tokens = _register_and_login(client)
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}
    assert client.get("/auth/me", headers=headers).status_code == 200

    clock.advance(900)

    assert client.get("/auth/me", headers=headers).status_code == 401


# @scenario specs/apps/edutech/be/behaviours/session.feature: A refresh token yields a new access token
def test_refresh_returns_a_new_access_token(client: TestClient) -> None:
    """Refresh returns a new access token."""
    tokens = _register_and_login(client)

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
    _register_and_login(client)

    response = client.post("/auth/refresh", json={"refresh_token": "nope"})

    assert response.status_code == 401


def test_refresh_with_expired_refresh_token_is_401(
    client: TestClient, clock: ManualClock
) -> None:
    """An expired refresh token returns 401."""
    tokens = _register_and_login(client)

    clock.advance(604800)

    response = client.post(
        "/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )
    assert response.status_code == 401


def test_refresh_with_access_token_is_401(client: TestClient) -> None:
    """An access token cannot be used to refresh."""
    tokens = _register_and_login(client)

    response = client.post(
        "/auth/refresh", json={"refresh_token": tokens["access_token"]}
    )

    assert response.status_code == 401


# @scenario specs/apps/edutech/be/behaviours/session.feature: Logging out revokes both tokens
def test_logout_returns_204_and_revokes_the_tokens(client: TestClient) -> None:
    """Logout returns 204 and revokes both tokens."""
    tokens = _register_and_login(client)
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
    alice = _register_and_login(client)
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
