"""Helpers for the route tests: the shared password, the fixed time, sign-in."""

from datetime import UTC, datetime

from fastapi.testclient import TestClient

from edutech_be.config import Settings, build_settings

NOW = datetime(2026, 10, 15, 12, 0, tzinfo=UTC)
PASSWORD = "correct horse"
# "password" is in the common list, so the weak-password outline can use it.
COMMON = frozenset({"password"})
# The defaults: 900 seconds for access tokens, 604800 seconds for refresh tokens.
SETTINGS: Settings = build_settings({})


def register(client: TestClient, email: str = "a@example.com") -> None:
    """Register an email with the shared password."""
    client.post("/auth/register", json={"email": email, "password": PASSWORD})


def register_and_login(client: TestClient) -> dict[str, str]:
    """Register the shared account, sign in, and return the token response."""
    register(client)
    response = client.post(
        "/auth/login", json={"email": "a@example.com", "password": PASSWORD}
    )
    return response.json()
