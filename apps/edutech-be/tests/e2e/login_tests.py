"""End-to-end tests for signing in."""

import pytest

from tests.e2e.support import LiveServer, StartServer, call, unique_local_part

pytestmark = pytest.mark.e2e

PASSWORD = "correct horse battery"


def _register(server: LiveServer, email: str) -> None:
    assert (
        call(
            server,
            "POST",
            "/auth/register",
            json={"email": email, "password": PASSWORD},
        ).status_code
        == 201
    )


# @scenario specs/apps/edutech/be/behaviours/login.feature: Logging in returns bearer tokens and an expiry
def test_logging_in_returns_bearer_tokens_and_the_default_900_second_expiry(
    start_server: StartServer,
) -> None:
    """Login returns bearer tokens and the default 900-second expiry."""
    server = start_server(
        {"ACCESS_TOKEN_TTL_SECONDS": None, "REFRESH_TOKEN_TTL_SECONDS": None}
    )
    email = f"{unique_local_part('ada')}@example.com"
    _register(server, email)

    response = call(
        server, "POST", "/auth/login", json={"email": email, "password": PASSWORD}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 900
    assert body["access_token"] and body["refresh_token"]  # noqa: PT018 one contract, kept as one assert


# @scenario specs/apps/edutech/be/behaviours/login.feature: Every login failure returns the same 401
@pytest.mark.parametrize(
    ("email_for", "password"),
    [
        ("registered", "wrong password here"),
        ("unknown", PASSWORD),
        ("malformed", PASSWORD),
    ],
)
def test_every_login_failure_returns_the_same_401(
    live_server: LiveServer, email_for: str, password: str
) -> None:
    """Every login failure returns the same 401 over HTTP."""
    registered = f"{unique_local_part('ada')}@example.com"
    _register(live_server, registered)
    email = {
        "registered": registered,
        "unknown": f"{unique_local_part('nobody')}@example.com",
        "malformed": "not-an-email",
    }[email_for]

    response = call(
        live_server, "POST", "/auth/login", json={"email": email, "password": password}
    )

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid email or password"}
    assert response.headers["WWW-Authenticate"] == "Bearer"
