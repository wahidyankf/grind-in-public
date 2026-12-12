"""Outbound SQL adapter: the auth store on SQLAlchemy Core and Postgres."""

from collections.abc import Generator
from contextlib import contextmanager
from datetime import datetime
from typing import Any, Protocol
from uuid import UUID

from sqlalchemy import (
    Column,
    ColumnElement,
    DateTime,
    MetaData,
    Table,
    Text,
    Uuid,
    func,
    select,
    update,
)
from sqlalchemy.dialects.postgresql import insert

from edutech_be.adapters.outbound.db import DatabaseEngine
from edutech_be.application.ports import AuthStore
from edutech_be.domain.auth_model import TokenRecord, User


def _column(*args: Any, **kwargs: Any) -> Column[Any]:
    # SQLAlchemy leaves the Column type argument unknown in a Table definition.
    # This helper fixes it at Any, so every column below passes strict typing.
    return Column(*args, **kwargs)


# Query-builder tables only. Schema changes go in hand-written Alembic revisions.
metadata = MetaData()

users = Table(
    "users",
    metadata,
    _column("id", Uuid, primary_key=True),
    _column("email", Text, nullable=False),
    _column("password_hash", Text, nullable=False),
    _column("created_at", DateTime(timezone=True), nullable=False),
    _column("created_by", Uuid, nullable=False),
    _column("updated_at", DateTime(timezone=True), nullable=False),
    _column("updated_by", Uuid, nullable=False),
    _column("deleted_at", DateTime(timezone=True)),
    _column("deleted_by", Uuid),
)

auth_tokens = Table(
    "auth_tokens",
    metadata,
    _column("id", Uuid, primary_key=True),
    _column("user_id", Uuid, nullable=False),
    _column("kind", Text, nullable=False),
    _column("token_hash", Text, nullable=False, unique=True),
    _column("expires_at", DateTime(timezone=True), nullable=False),
    _column("revoked_at", DateTime(timezone=True)),
    _column("created_at", DateTime(timezone=True), nullable=False),
    _column("created_by", Uuid, nullable=False),
    _column("updated_at", DateTime(timezone=True), nullable=False),
    _column("updated_by", Uuid, nullable=False),
    _column("deleted_at", DateTime(timezone=True)),
    _column("deleted_by", Uuid),
)


class SqlConnection(Protocol):
    """The one call SqlAuthStore makes on a connection.

    A unit test can pass a double here instead of a real connection.
    """

    def execute(self, statement: Any) -> Any:
        """Run a SQL statement and return its result."""
        ...


class SqlAuthStore:
    """AuthStore on SQLAlchemy Core. Never commits; the caller owns the transaction."""

    def __init__(self, connection: SqlConnection) -> None:
        """Use the connection for every query."""
        self._connection = connection

    def find_user_by_email(self, email: str) -> User | None:
        """Find a user by email, ignoring case."""
        return self._find_user(func.lower(users.c.email) == email.lower())

    def find_user_by_id(self, user_id: UUID) -> User | None:
        """Find a user by id, or return None."""
        return self._find_user(users.c.id == user_id)

    def insert_user(self, user: User) -> bool:
        """Insert a user; return False when the email conflicts with another user."""
        # No conflict target: the only unique rules are the email index and the id key.
        statement = (
            insert(users)
            .values(
                id=user.id,
                email=user.email,
                password_hash=user.password_hash,
                created_at=user.created_at,
                created_by=user.id,
                updated_at=user.created_at,
                updated_by=user.id,
            )
            .on_conflict_do_nothing()
            # RETURNING gives a row only when the insert happened. rowcount is -1 here.
            .returning(users.c.id)
        )
        return self._connection.execute(statement).first() is not None

    def insert_token(self, token: TokenRecord) -> None:
        """Insert a token row; the database sets the timestamps."""
        # created_at and updated_at come from the database defaults.
        self._connection.execute(
            insert(auth_tokens).values(
                id=token.id,
                user_id=token.user_id,
                kind=token.kind,
                token_hash=token.token_hash,
                expires_at=token.expires_at,
                revoked_at=token.revoked_at,
                created_by=token.user_id,
                updated_by=token.user_id,
            )
        )

    def find_token_by_hash(self, token_hash: str) -> TokenRecord | None:
        """Find a token by its hash, or return None."""
        row = (
            self._connection.execute(
                select(auth_tokens).where(
                    auth_tokens.c.token_hash == token_hash,
                    auth_tokens.c.deleted_at.is_(None),
                )
            )
            .mappings()
            .first()
        )
        if row is None:
            return None
        return TokenRecord(
            id=row["id"],
            user_id=row["user_id"],
            kind=row["kind"],
            token_hash=row["token_hash"],
            expires_at=row["expires_at"],
            revoked_at=row["revoked_at"],
        )

    def revoke_token(
        self, token_id: UUID, revoked_at: datetime, actor_id: UUID
    ) -> None:
        """Set revoked_at on a token and record who revoked it."""
        self._connection.execute(
            update(auth_tokens)
            .where(auth_tokens.c.id == token_id)
            .values(revoked_at=revoked_at, updated_by=actor_id)
        )

    def _find_user(self, condition: ColumnElement[bool]) -> User | None:
        row = (
            self._connection.execute(
                select(users).where(condition, users.c.deleted_at.is_(None))
            )
            .mappings()
            .first()
        )
        if row is None:
            return None
        return User(
            id=row["id"],
            email=row["email"],
            password_hash=row["password_hash"],
            created_at=row["created_at"],
        )


@contextmanager
def open_sql_auth_store(engine: DatabaseEngine) -> Generator[AuthStore]:
    """Yield an auth store on one transaction, committed on a normal exit."""
    # One transaction per use: commit when the block ends, roll back when it raises.
    with engine.begin() as connection:
        yield SqlAuthStore(connection)
