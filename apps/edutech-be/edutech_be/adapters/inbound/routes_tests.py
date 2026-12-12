"""Route tests for health, registration, and login, run against fakes."""

import pytest
from fastapi.testclient import TestClient

from tests.route_support import PASSWORD, register, register_and_login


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
    register(client)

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
    tokens = register_and_login(client)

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
    register(client)

    response = client.post("/auth/login", json={"email": email, "password": password})

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid email or password"}
    assert response.headers["WWW-Authenticate"] == "Bearer"
