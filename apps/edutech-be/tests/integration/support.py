"""Helpers for the auth integration tests: sign-up, sign-in, and bearer headers."""

from fastapi.testclient import TestClient

EMAIL = "ada@example.com"
PASSWORD = "correct horse battery"


def register(client: TestClient, email: str = EMAIL, password: str = PASSWORD) -> None:
    """Register an account and check that the server created it."""
    assert (
        client.post(
            "/auth/register", json={"email": email, "password": password}
        ).status_code
        == 201
    )


def sign_in(
    client: TestClient, email: str = EMAIL, password: str = PASSWORD
) -> dict[str, str]:
    """Register an account, sign in, and return the token response."""
    register(client, email, password)
    response = client.post("/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200
    return response.json()


def bearer(token: str) -> dict[str, str]:
    """Return the Authorization header for an access token."""
    return {"Authorization": f"Bearer {token}"}
