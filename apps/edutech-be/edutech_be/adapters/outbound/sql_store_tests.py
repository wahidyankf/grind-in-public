"""Tests for the SQL auth store, with a fake connection."""

from datetime import UTC, datetime
from uuid import UUID

from edutech_be.adapters.outbound.sql_store import SqlAuthStore
from edutech_be.domain.auth_model import TokenRecord, User
from tests.doubles.fake_database import FakeConnection, FakeResult

NOW = datetime(2026, 10, 15, 12, 0, tzinfo=UTC)
USER_ID = UUID(int=1)
TOKEN_ID = UUID(int=2)


def _user_row() -> dict[str, object]:
    return {
        "id": USER_ID,
        "email": "a@example.com",
        "password_hash": "hash",
        "created_at": NOW,
    }


def _token_row() -> dict[str, object]:
    return {
        "id": TOKEN_ID,
        "user_id": USER_ID,
        "kind": "refresh",
        "token_hash": "token-hash",
        "expires_at": NOW,
        "revoked_at": None,
    }


def test_find_user_by_email_returns_the_stored_user() -> None:
    """find_user_by_email maps the row to a user."""
    store = SqlAuthStore(FakeConnection([FakeResult([_user_row()])]))

    user = store.find_user_by_email("A@Example.com")

    assert user == User(
        id=USER_ID, email="a@example.com", password_hash="hash", created_at=NOW
    )


def test_find_user_by_email_returns_none_when_no_row_matches() -> None:
    """find_user_by_email returns None when no row matches."""
    store = SqlAuthStore(FakeConnection())

    assert store.find_user_by_email("nobody@example.com") is None


def test_find_user_by_id_returns_the_stored_user() -> None:
    """find_user_by_id maps the row to a user."""
    store = SqlAuthStore(FakeConnection([FakeResult([_user_row()])]))

    user = store.find_user_by_id(USER_ID)

    assert user is not None and user.email == "a@example.com"  # noqa: PT018 one lookup check


def test_find_user_by_id_returns_none_when_no_row_matches() -> None:
    """find_user_by_id returns None when no row matches."""
    assert SqlAuthStore(FakeConnection()).find_user_by_id(USER_ID) is None


def test_insert_user_reports_true_when_the_row_came_back() -> None:
    """insert_user returns True when the insert returned a row."""
    connection = FakeConnection([FakeResult([{"id": USER_ID}])])
    user = User(id=USER_ID, email="a@example.com", password_hash="h", created_at=NOW)

    assert SqlAuthStore(connection).insert_user(user) is True
    assert "INSERT INTO users" in str(connection.statements[0])


def test_insert_user_reports_false_when_the_email_conflicts() -> None:
    """insert_user returns False when the email conflicts."""
    user = User(id=USER_ID, email="a@example.com", password_hash="h", created_at=NOW)

    assert SqlAuthStore(FakeConnection()).insert_user(user) is False


def test_insert_token_writes_one_row_to_auth_tokens() -> None:
    """insert_token writes one row to auth_tokens."""
    connection = FakeConnection()
    token = TokenRecord(
        id=TOKEN_ID,
        user_id=USER_ID,
        kind="access",
        token_hash="token-hash",
        expires_at=NOW,
        revoked_at=None,
    )

    SqlAuthStore(connection).insert_token(token)

    assert len(connection.statements) == 1
    assert "INSERT INTO auth_tokens" in str(connection.statements[0])


def test_find_token_by_hash_returns_the_stored_token() -> None:
    """find_token_by_hash maps the row to a token record."""
    store = SqlAuthStore(FakeConnection([FakeResult([_token_row()])]))

    token = store.find_token_by_hash("token-hash")

    assert token == TokenRecord(
        id=TOKEN_ID,
        user_id=USER_ID,
        kind="refresh",
        token_hash="token-hash",
        expires_at=NOW,
        revoked_at=None,
    )


def test_find_token_by_hash_returns_none_when_no_row_matches() -> None:
    """find_token_by_hash returns None when no row matches."""
    assert SqlAuthStore(FakeConnection()).find_token_by_hash("missing") is None


def test_revoke_token_updates_the_token_row() -> None:
    """revoke_token updates the token row."""
    connection = FakeConnection()

    SqlAuthStore(connection).revoke_token(TOKEN_ID, NOW, USER_ID)

    assert len(connection.statements) == 1
    assert "UPDATE auth_tokens" in str(connection.statements[0])
