"""End-to-end checks of the settings that the server reads from the environment."""

import pytest
from sqlalchemy.engine import make_url

from edutech_be.config import DEFAULT_DATABASE_URL
from tests.e2e.support import (
    LiveServer,
    StartServer,
    call,
    configured_database_url,
    database_engine,
    token_lifetime_seconds,
    unique_local_part,
    user_count,
    wait_for_log,
)

pytestmark = pytest.mark.e2e

PASSWORD = "correct horse battery"
# The lifetime is read from the database. Allow a few seconds of clock skew.
TOLERANCE_SECONDS = 5


# @scenario specs/apps/edutech/be/behaviours/configuration.feature: The database URL defaults to the local compose database and is set by DATABASE_URL
def test_the_database_url_defaults_to_the_compose_database_when_unset(
    start_server: StartServer,
) -> None:
    """With no DATABASE_URL set, the server uses the compose database."""
    # The default address is the compose database. If it answers, the account
    # lands in it. If not, the failed connection must name that host and port.
    server = start_server({"DATABASE_URL": None})
    email = f"{unique_local_part('ada')}@example.com"

    response = call(
        server, "POST", "/auth/register", json={"email": email, "password": PASSWORD}
    )

    if response.status_code == 201:
        assert user_count(database_engine(DEFAULT_DATABASE_URL), email) == 1
    else:
        assert response.status_code == 500
        default = make_url(DEFAULT_DATABASE_URL)
        log = wait_for_log(server, f"port {default.port} failed")
        assert default.host is not None
        assert default.host in log
        assert f"port {default.port} failed" in log


# @scenario specs/apps/edutech/be/behaviours/configuration.feature: The database URL defaults to the local compose database and is set by DATABASE_URL
def test_the_database_url_set_by_environment_is_the_one_the_server_uses(
    start_server: StartServer,
) -> None:
    """The DATABASE_URL in the environment is the one the server uses."""
    # A missing database name appears in the failure, which shows the URL was used.
    missing = f"other_{unique_local_part('db').split('-')[-1]}"
    url = (
        make_url(configured_database_url())
        .set(database=missing)
        .render_as_string(hide_password=False)
    )
    server = start_server({"DATABASE_URL": url})

    response = call(
        server,
        "POST",
        "/auth/register",
        json={"email": "ada@example.com", "password": PASSWORD},
    )

    assert response.status_code == 500
    assert missing in wait_for_log(server, missing)


# @scenario specs/apps/edutech/be/behaviours/configuration.feature: Token lifetimes default to 15 minutes and 7 days and are set by environment variables
def test_token_lifetimes_default_to_15_minutes_and_7_days(
    start_server: StartServer,
) -> None:
    """Token lifetimes default to 15 minutes and 7 days over HTTP."""
    server = start_server(
        {"ACCESS_TOKEN_TTL_SECONDS": None, "REFRESH_TOKEN_TTL_SECONDS": None}
    )
    tokens = _register_and_login(server)

    assert tokens["expires_in"] == 900
    engine = database_engine()
    assert (
        abs(token_lifetime_seconds(engine, tokens["refresh_token"]) - 604800)
        < TOLERANCE_SECONDS
    )


# @scenario specs/apps/edutech/be/behaviours/configuration.feature: Token lifetimes default to 15 minutes and 7 days and are set by environment variables
def test_token_lifetimes_set_by_environment_variables_are_used(
    start_server: StartServer,
) -> None:
    """Token lifetime variables set in the environment are used."""
    server = start_server(
        {"ACCESS_TOKEN_TTL_SECONDS": "60", "REFRESH_TOKEN_TTL_SECONDS": "3600"}
    )
    tokens = _register_and_login(server)

    assert tokens["expires_in"] == 60
    engine = database_engine()
    assert (
        abs(token_lifetime_seconds(engine, tokens["refresh_token"]) - 3600)
        < TOLERANCE_SECONDS
    )


def _register_and_login(server: LiveServer) -> dict[str, str]:
    email = f"{unique_local_part('ada')}@example.com"
    assert (
        call(
            server,
            "POST",
            "/auth/register",
            json={"email": email, "password": PASSWORD},
        ).status_code
        == 201
    )
    response = call(
        server, "POST", "/auth/login", json={"email": email, "password": PASSWORD}
    )
    assert response.status_code == 200
    return response.json()
