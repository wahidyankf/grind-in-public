"""End-to-end tests for the session: current user, refresh, and logout."""

import pytest

from tests.e2e.support import (
    LiveServer,
    call,
    database_engine,
    rewind_token_expiry,
    unique_local_part,
)

pytestmark = pytest.mark.e2e

PASSWORD = "correct horse battery"


def _sign_in(server: LiveServer, name: str = "ada") -> tuple[str, dict[str, str]]:
    email = f"{unique_local_part(name)}@example.com"
    registered = call(
        server, "POST", "/auth/register", json={"email": email, "password": PASSWORD}
    )
    assert registered.status_code == 201
    response = call(
        server, "POST", "/auth/login", json={"email": email, "password": PASSWORD}
    )
    assert response.status_code == 200
    return email, response.json()


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


# @scenario specs/apps/edutech/be/behaviours/session.feature: The current user is returned for a valid access token
def test_the_current_user_is_returned_over_http(live_server: LiveServer) -> None:
    """GET /auth/me returns the signed-in user over HTTP."""
    email, tokens = _sign_in(live_server)

    response = call(
        live_server, "GET", "/auth/me", headers=_bearer(tokens["access_token"])
    )

    assert response.status_code == 200
    assert response.json()["email"] == email
    assert set(response.json()) == {"id", "email"}


# @scenario specs/apps/edutech/be/behaviours/session.feature: A missing or invalid access token is refused with a bearer challenge
@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer an-invalid-token"}])
def test_a_missing_or_invalid_access_token_is_refused_with_a_bearer_challenge(
    live_server: LiveServer, headers: dict[str, str]
) -> None:
    """A missing or invalid access token gets 401 with a Bearer challenge."""
    _sign_in(live_server)

    response = call(live_server, "GET", "/auth/me", headers=headers)

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"


# @scenario specs/apps/edutech/be/behaviours/session.feature: A refresh token cannot be used as an access token
def test_a_refresh_token_cannot_be_used_as_an_access_token(
    live_server: LiveServer,
) -> None:
    """A refresh token is refused on GET /auth/me."""
    _, tokens = _sign_in(live_server)

    response = call(
        live_server, "GET", "/auth/me", headers=_bearer(tokens["refresh_token"])
    )

    assert response.status_code == 401


# @scenario specs/apps/edutech/be/behaviours/session.feature: An access token stops working after its lifetime
def test_an_access_token_stops_working_after_its_900_second_lifetime(
    live_server: LiveServer,
) -> None:
    """An access token stops working after its 900-second lifetime."""
    _, tokens = _sign_in(live_server)
    # The run cannot wait 900 seconds, so the expiry moves back by that much.
    rewind_token_expiry(database_engine(), tokens["access_token"], 900)

    response = call(
        live_server, "GET", "/auth/me", headers=_bearer(tokens["access_token"])
    )

    assert response.status_code == 401


# @scenario specs/apps/edutech/be/behaviours/session.feature: A refresh token yields a new access token
def test_a_refresh_token_yields_a_new_access_token_that_works(
    live_server: LiveServer,
) -> None:
    """A refresh token yields an access token that works."""
    _, tokens = _sign_in(live_server)

    response = call(
        live_server,
        "POST",
        "/auth/refresh",
        json={"refresh_token": tokens["refresh_token"]},
    )

    assert response.status_code == 200
    assert response.json()["expires_in"] == 900
    new_access = response.json()["access_token"]
    assert (
        call(live_server, "GET", "/auth/me", headers=_bearer(new_access)).status_code
        == 200
    )


# @scenario specs/apps/edutech/be/behaviours/session.feature: A bad, expired or access-type token is refused at refresh
@pytest.mark.parametrize("kind", ["unknown", "expired", "access"])
def test_a_bad_expired_or_access_token_is_refused_at_refresh(
    live_server: LiveServer, kind: str
) -> None:
    """A bad, expired, or access token is refused at refresh."""
    _, tokens = _sign_in(live_server)
    if kind == "expired":
        rewind_token_expiry(database_engine(), tokens["refresh_token"], 604800)
    token = {
        "unknown": "never-issued",
        "expired": tokens["refresh_token"],
        "access": tokens["access_token"],
    }[kind]

    response = call(live_server, "POST", "/auth/refresh", json={"refresh_token": token})

    assert response.status_code == 401


# @scenario specs/apps/edutech/be/behaviours/session.feature: Logging out revokes both tokens
def test_logging_out_revokes_both_tokens(live_server: LiveServer) -> None:
    """Logging out revokes both tokens."""
    _, alice = _sign_in(live_server, "ada")
    _, bob = _sign_in(live_server, "bob")

    refused = call(
        live_server,
        "POST",
        "/auth/logout",
        headers=_bearer(alice["access_token"]),
        json={"refresh_token": bob["refresh_token"]},
    )
    assert refused.status_code == 401

    signed_out = call(
        live_server,
        "POST",
        "/auth/logout",
        headers=_bearer(alice["access_token"]),
        json={"refresh_token": alice["refresh_token"]},
    )
    assert signed_out.status_code == 204
    assert (
        call(
            live_server, "GET", "/auth/me", headers=_bearer(alice["access_token"])
        ).status_code
        == 401
    )
    refreshed = call(
        live_server,
        "POST",
        "/auth/refresh",
        json={"refresh_token": alice["refresh_token"]},
    )
    assert refreshed.status_code == 401
