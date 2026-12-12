"""Integration tests for the auth routes against a real database."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection, func, select

from edutech_be.adapters.inbound.routes import get_store
from edutech_be.adapters.outbound.sql_store import SqlAuthStore, users
from edutech_be.application import auth
from edutech_be.application.auth import AuthPorts
from edutech_be.config import build_settings
from edutech_be.main import create_app
from tests.doubles.ports import ManualClock

pytestmark = pytest.mark.integration

PASSWORD = "correct horse battery"
EMAIL = "ada@example.com"


@pytest.fixture
def client(connection: Connection, ports: AuthPorts) -> Iterator[TestClient]:
    """A test client for the app, wired to the test transaction."""
    app = create_app(build_settings({}), ports)
    app.dependency_overrides[get_store] = lambda: SqlAuthStore(connection)
    yield TestClient(app)
    app.dependency_overrides.clear()


def _register(client: TestClient, email: str = EMAIL, password: str = PASSWORD) -> None:
    assert (
        client.post(
            "/auth/register", json={"email": email, "password": password}
        ).status_code
        == 201
    )


def _sign_in(
    client: TestClient, email: str = EMAIL, password: str = PASSWORD
) -> dict[str, str]:
    _register(client, email, password)
    response = client.post("/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200
    return response.json()


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


# @scenario specs/apps/edutech/be/behaviours/register.feature: Registering a new user returns 201 with the normalized email
def test_registering_returns_201_with_the_normalized_email(client: TestClient) -> None:
    """Registering returns 201 with the normalized email."""
    response = client.post(
        "/auth/register", json={"email": "  Ada@Example.COM ", "password": PASSWORD}
    )

    assert response.status_code == 201
    assert response.json() == {"email": "ada@example.com"}


# @scenario specs/apps/edutech/be/behaviours/register.feature: Registering a taken email returns 409
def test_registering_a_taken_email_returns_409_and_keeps_the_first_login(
    client: TestClient,
) -> None:
    """A taken email returns 409 and the first login still works."""
    _register(client)

    response = client.post(
        "/auth/register",
        json={"email": "ADA@example.com", "password": "another long passphrase"},
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "Email is already registered"}
    login = client.post("/auth/login", json={"email": EMAIL, "password": PASSWORD})
    assert login.status_code == 200


# @scenario specs/apps/edutech/be/behaviours/register.feature: Registering with a weak password returns 422
@pytest.mark.parametrize("password", ["abcdefg", "a" * 65, "PASSWORD"])
def test_registering_with_a_weak_password_returns_422(
    client: TestClient, password: str
) -> None:
    """A weak password returns 422."""
    response = client.post(
        "/auth/register", json={"email": EMAIL, "password": password}
    )

    assert response.status_code == 422
    assert response.json() == {
        "detail": "Password must be 8 to 64 characters and not a common password"
    }


# @scenario specs/apps/edutech/be/behaviours/register.feature: Registering with a malformed email returns 422
def test_registering_with_a_malformed_email_returns_422(client: TestClient) -> None:
    """A malformed email returns 422."""
    response = client.post(
        "/auth/register", json={"email": "not-an-email", "password": PASSWORD}
    )

    assert response.status_code == 422
    assert response.json() == {"detail": "Invalid email"}


# @scenario specs/apps/edutech/be/behaviours/register.feature: A password of exactly 8 or 64 characters is accepted
@pytest.mark.parametrize("password", ["abcdefgh", "a" * 64])
def test_passwords_of_8_and_64_characters_are_stored(
    client: TestClient, password: str
) -> None:
    """Passwords of 8 and 64 characters are stored."""
    response = client.post(
        "/auth/register", json={"email": EMAIL, "password": password}
    )

    assert response.status_code == 201
    assert (
        client.post(
            "/auth/login", json={"email": EMAIL, "password": password}
        ).status_code
        == 200
    )


# @scenario specs/apps/edutech/be/behaviours/login.feature: Logging in returns bearer tokens and an expiry
def test_logging_in_returns_bearer_tokens_and_a_900_second_expiry(
    client: TestClient,
) -> None:
    """Login returns bearer tokens and a 900-second expiry."""
    _register(client)

    response = client.post("/auth/login", json={"email": EMAIL, "password": PASSWORD})

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 900
    assert body["access_token"] and body["refresh_token"]  # noqa: PT018 one contract, kept as one assert


# @scenario specs/apps/edutech/be/behaviours/login.feature: Every login failure returns the same 401
@pytest.mark.parametrize(
    ("email", "password"),
    [
        (EMAIL, "wrong password here"),
        ("nobody@example.com", PASSWORD),
        ("not-an-email", PASSWORD),
    ],
)
def test_every_login_failure_returns_the_same_401(
    client: TestClient, email: str, password: str
) -> None:
    """Every login failure returns the same 401."""
    _register(client)

    response = client.post("/auth/login", json={"email": email, "password": password})

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid email or password"}
    assert response.headers["WWW-Authenticate"] == "Bearer"


# @scenario specs/apps/edutech/be/behaviours/session.feature: The current user is returned for a valid access token
def test_the_current_user_is_returned_for_a_valid_access_token(
    client: TestClient,
) -> None:
    """A valid access token returns the current user."""
    tokens = _sign_in(client)

    response = client.get("/auth/me", headers=_bearer(tokens["access_token"]))

    assert response.status_code == 200
    assert response.json()["email"] == EMAIL
    assert set(response.json()) == {"id", "email"}


# @scenario specs/apps/edutech/be/behaviours/session.feature: A missing or invalid access token is refused with a bearer challenge
@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer an-invalid-token"}])
def test_a_missing_or_invalid_access_token_is_refused_with_a_bearer_challenge(
    client: TestClient, headers: dict[str, str]
) -> None:
    """A missing or invalid access token gets 401 with a Bearer challenge."""
    _sign_in(client)

    response = client.get("/auth/me", headers=headers)

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"


# @scenario specs/apps/edutech/be/behaviours/session.feature: A refresh token cannot be used as an access token
def test_a_refresh_token_cannot_be_used_as_an_access_token(client: TestClient) -> None:
    """A refresh token is refused on GET /auth/me."""
    tokens = _sign_in(client)

    response = client.get("/auth/me", headers=_bearer(tokens["refresh_token"]))

    assert response.status_code == 401


# @scenario specs/apps/edutech/be/behaviours/session.feature: An access token stops working after its lifetime
def test_an_access_token_stops_working_after_its_900_second_lifetime(
    client: TestClient, clock: ManualClock
) -> None:
    """An access token stops working after its 900-second lifetime."""
    tokens = _sign_in(client)
    clock.advance(900)

    response = client.get("/auth/me", headers=_bearer(tokens["access_token"]))

    assert response.status_code == 401


# @scenario specs/apps/edutech/be/behaviours/session.feature: A refresh token yields a new access token
def test_a_refresh_token_yields_a_new_access_token_that_works(
    client: TestClient,
) -> None:
    """A refresh token yields an access token that works."""
    tokens = _sign_in(client)

    response = client.post(
        "/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )

    assert response.status_code == 200
    assert response.json()["expires_in"] == 900
    new_access = response.json()["access_token"]
    assert client.get("/auth/me", headers=_bearer(new_access)).status_code == 200


# @scenario specs/apps/edutech/be/behaviours/session.feature: A bad, expired or access-type token is refused at refresh
@pytest.mark.parametrize("kind", ["unknown", "expired", "access"])
def test_a_bad_expired_or_access_token_is_refused_at_refresh(
    client: TestClient, clock: ManualClock, kind: str
) -> None:
    """A bad, expired, or access token is refused at refresh."""
    tokens = _sign_in(client)
    if kind == "expired":
        clock.advance(604800)
    token = {
        "unknown": "never-issued",
        "expired": tokens["refresh_token"],
        "access": tokens["access_token"],
    }[kind]

    response = client.post("/auth/refresh", json={"refresh_token": token})

    assert response.status_code == 401


# @scenario specs/apps/edutech/be/behaviours/session.feature: Logging out revokes both tokens
def test_logging_out_revokes_both_tokens(client: TestClient) -> None:
    """Logging out revokes both tokens."""
    alice = _sign_in(client)
    _register(client, "bob@example.com", "another long passphrase")
    bob = client.post(
        "/auth/login",
        json={"email": "bob@example.com", "password": "another long passphrase"},
    ).json()

    refused = client.post(
        "/auth/logout",
        headers=_bearer(alice["access_token"]),
        json={"refresh_token": bob["refresh_token"]},
    )
    assert refused.status_code == 401

    signed_out = client.post(
        "/auth/logout",
        headers=_bearer(alice["access_token"]),
        json={"refresh_token": alice["refresh_token"]},
    )
    assert signed_out.status_code == 204
    assert (
        client.get("/auth/me", headers=_bearer(alice["access_token"])).status_code
        == 401
    )
    assert (
        client.post(
            "/auth/refresh", json={"refresh_token": alice["refresh_token"]}
        ).status_code
        == 401
    )


def test_the_auth_service_still_checks_duplicates_case_insensitively(
    connection: Connection, ports: AuthPorts
) -> None:
    """The auth service rejects duplicate emails regardless of case."""
    from edutech_be.adapters.outbound.sql_store import SqlAuthStore

    store = SqlAuthStore(connection)
    auth.register(store, ports, EMAIL, PASSWORD)

    with pytest.raises(auth.EmailTaken):
        auth.register(store, ports, "ADA@example.com", "another long passphrase")

    # Only one row may exist for the address, whatever the letter case. The stored email is normalised.
    rows = (
        connection.execute(
            select(users.c.email).where(func.lower(users.c.email) == EMAIL)
        )
        .scalars()
        .all()
    )
    assert rows == [EMAIL]
