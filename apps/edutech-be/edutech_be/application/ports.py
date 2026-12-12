"""Outbound port of the auth use cases. Adapters implement it."""

from contextlib import AbstractContextManager
from datetime import datetime
from typing import Any, Protocol
from uuid import UUID

from edutech_be.domain.auth_model import TokenRecord, User


class AuthStore(Protocol):
    """Data access for the auth service. Soft-deleted rows are never returned."""

    def find_user_by_email(self, email: str) -> User | None:
        """Return the user with this email, or None."""
        ...

    def find_user_by_id(self, user_id: UUID) -> User | None:
        """Return the user with this id, or None."""
        ...

    # Returns False when the email is already taken.
    def insert_user(self, user: User) -> bool:
        """Insert a user; return False when the email is already taken."""
        ...

    def insert_token(self, token: TokenRecord) -> None:
        """Store a token record."""
        ...

    def find_token_by_hash(self, token_hash: str) -> TokenRecord | None:
        """Return the token record with this hash, or None."""
        ...

    def revoke_token(
        self, token_id: UUID, revoked_at: datetime, actor_id: UUID
    ) -> None:
        """Mark a token revoked at the given time, by the given actor."""
        ...


class DatabaseEngine(Protocol):
    """The part of SQLAlchemy's Engine the app uses, so unit tests can pass a double."""

    def begin(self) -> AbstractContextManager[Any]:
        """Open a connection in a transaction for the block."""
        ...

    def dispose(self) -> None:
        """Release the engine's connections."""
        ...
