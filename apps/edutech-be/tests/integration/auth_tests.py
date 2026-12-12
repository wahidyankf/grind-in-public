"""Integration tests for account registration against a real database."""

import pytest
from fastapi.testclient import TestClient

from tests.integration.support import EMAIL, PASSWORD, register

pytestmark = pytest.mark.integration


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
    register(client)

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
