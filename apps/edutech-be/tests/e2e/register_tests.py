"""End-to-end tests for registration."""

import pytest

from tests.e2e.support import LiveServer, call, unique_local_part

pytestmark = pytest.mark.e2e

PASSWORD = "correct horse battery"


# @scenario specs/apps/edutech/be/behaviours/register.feature: Registering a new user returns 201 with the normalized email
def test_registering_returns_201_with_the_normalized_email(
    live_server: LiveServer,
) -> None:
    """Registering returns 201 with the normalized email."""
    local = unique_local_part("ada")

    response = call(
        live_server,
        "POST",
        "/auth/register",
        json={"email": f"  {local.capitalize()}@Example.COM ", "password": PASSWORD},
    )

    assert response.status_code == 201
    assert response.json() == {"email": f"{local}@example.com"}


# @scenario specs/apps/edutech/be/behaviours/register.feature: Registering a taken email returns 409
def test_registering_a_taken_email_returns_409_and_keeps_the_first_login(
    live_server: LiveServer,
) -> None:
    """A taken email returns 409 and the first login still works."""
    local = unique_local_part("ada")
    email = f"{local}@example.com"
    call(
        live_server,
        "POST",
        "/auth/register",
        json={"email": email, "password": PASSWORD},
    )

    response = call(
        live_server,
        "POST",
        "/auth/register",
        json={
            "email": local.upper() + "@example.com",
            "password": "another long passphrase",
        },
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "Email is already registered"}
    login = call(
        live_server, "POST", "/auth/login", json={"email": email, "password": PASSWORD}
    )
    assert login.status_code == 200


# @scenario specs/apps/edutech/be/behaviours/register.feature: Registering with a weak password returns 422
@pytest.mark.parametrize("password", ["abcdefg", "a" * 65, "PASSWORD"])
def test_registering_with_a_weak_password_returns_422(
    live_server: LiveServer, password: str
) -> None:
    """A weak password returns 422."""
    email = f"{unique_local_part('ada')}@example.com"

    response = call(
        live_server,
        "POST",
        "/auth/register",
        json={"email": email, "password": password},
    )

    assert response.status_code == 422
    assert response.json() == {
        "detail": "Password must be 8 to 64 characters and not a common password"
    }


# @scenario specs/apps/edutech/be/behaviours/register.feature: Registering with a malformed email returns 422
def test_registering_with_a_malformed_email_returns_422(
    live_server: LiveServer,
) -> None:
    """A malformed email returns 422."""
    response = call(
        live_server,
        "POST",
        "/auth/register",
        json={"email": "not-an-email", "password": PASSWORD},
    )

    assert response.status_code == 422
    assert response.json() == {"detail": "Invalid email"}


# @scenario specs/apps/edutech/be/behaviours/register.feature: A password of exactly 8 or 64 characters is accepted
@pytest.mark.parametrize("password", ["abcdefgh", "a" * 64])
def test_passwords_of_8_and_64_characters_are_accepted(
    live_server: LiveServer, password: str
) -> None:
    """Passwords of 8 and 64 characters are accepted."""
    email = f"{unique_local_part('ada')}@example.com"

    response = call(
        live_server,
        "POST",
        "/auth/register",
        json={"email": email, "password": password},
    )

    assert response.status_code == 201
    assert response.json() == {"email": email}
