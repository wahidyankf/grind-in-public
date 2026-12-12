"""Integration tests for the database: queries, migrations, and triggers."""

from dataclasses import replace
from datetime import UTC, datetime, timedelta

import pytest
from alembic import command
from sqlalchemy import Connection, inspect, literal, select, update
from sqlalchemy.exc import DBAPIError

from edutech_be.adapters.outbound.db import create_db_engine
from edutech_be.adapters.outbound.migrations import alembic_config
from edutech_be.adapters.outbound.sql_store import SqlAuthStore, auth_tokens, users
from edutech_be.adapters.outbound.tokens import hash_token
from edutech_be.application import auth
from edutech_be.application.auth import AuthPorts, TokenLifetimes
from edutech_be.config import (
    DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
    DEFAULT_REFRESH_TOKEN_TTL_SECONDS,
    settings_from_environment,
)

pytestmark = pytest.mark.integration

PASSWORD = "correct horse battery"
EMAIL = "ada@example.com"
SETTINGS = TokenLifetimes(
    access_token_ttl_seconds=DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
    refresh_token_ttl_seconds=DEFAULT_REFRESH_TOKEN_TTL_SECONDS,
)


def test_query_builder_runs_against_postgres() -> None:
    """The query builder runs against Postgres."""
    engine = create_db_engine(settings_from_environment().database_url)

    with engine.connect() as connection:
        value = connection.execute(select(literal(1))).scalar_one()

    engine.dispose()
    assert value == 1


def test_migrations_reach_head() -> None:
    """Migrations upgrade the database to head."""
    command.upgrade(alembic_config(), "head")

    engine = create_db_engine(settings_from_environment().database_url)
    with engine.connect() as connection:
        tables = inspect(connection).get_table_names()
    engine.dispose()

    assert "alembic_version" in tables


def test_database_rejects_delete_on_users(
    connection: Connection, ports: AuthPorts
) -> None:
    """Postgres rejects deleting a user row."""
    store = SqlAuthStore(connection)
    auth.register(store, ports, EMAIL, PASSWORD)

    # A savepoint keeps the outer transaction usable after the trigger error.
    with pytest.raises(DBAPIError, match="hard delete"), connection.begin_nested():
        connection.execute(users.delete())

    assert store.find_user_by_email(EMAIL) is not None


def test_database_rejects_delete_on_auth_tokens(
    connection: Connection, ports: AuthPorts
) -> None:
    """Postgres rejects deleting a token row."""
    store = SqlAuthStore(connection)
    auth.register(store, ports, EMAIL, PASSWORD)
    auth.login(store, ports, SETTINGS, EMAIL, PASSWORD)

    with pytest.raises(DBAPIError, match="hard delete"), connection.begin_nested():
        connection.execute(auth_tokens.delete())


def test_trigger_sets_updated_at_on_update(
    connection: Connection, ports: AuthPorts
) -> None:
    """A trigger sets updated_at on update."""
    store = SqlAuthStore(connection)
    auth.register(store, ports, EMAIL, PASSWORD)
    pair = auth.login(store, ports, SETTINGS, EMAIL, PASSWORD)
    token = store.find_token_by_hash(hash_token(pair.refresh_token))
    assert token is not None

    # Move updated_at back, then revoke. The trigger should set it to a fresh time.
    old = datetime(2000, 1, 1, tzinfo=UTC)
    connection.execute(
        update(auth_tokens).where(auth_tokens.c.id == token.id).values(updated_at=old)
    )
    store.revoke_token(token.id, datetime.now(UTC), token.user_id)

    updated_at = connection.execute(
        select(auth_tokens.c.updated_at).where(auth_tokens.c.id == token.id)
    ).scalar_one()
    assert updated_at > old


def test_an_access_token_past_its_expiry_is_rejected_by_postgres(
    connection: Connection, ports: AuthPorts
) -> None:
    """Postgres rejects an access token past its expiry."""
    store = SqlAuthStore(connection)
    auth.register(store, ports, EMAIL, PASSWORD)
    pair = auth.login(store, ports, SETTINGS, EMAIL, PASSWORD)
    later = ports.now() + timedelta(seconds=SETTINGS.access_token_ttl_seconds + 1)

    with pytest.raises(auth.InvalidToken):
        auth.get_current_user(
            store, replace(ports, now=lambda: later), pair.access_token
        )
