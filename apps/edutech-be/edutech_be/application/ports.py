"""Outbound port of the auth use cases. Adapters implement it."""

from datetime import datetime
from typing import Protocol
from uuid import UUID

from edutech_be.domain.auth_model import TokenRecord, User


class AuthStore(Protocol):
    """Data access for the auth service. Soft-deleted rows are never returned."""

    def find_user_by_email(self, email: str) -> User | None: ...

    def find_user_by_id(self, user_id: UUID) -> User | None: ...

    # Returns False when the email is already taken.
    def insert_user(self, user: User) -> bool: ...

    def insert_token(self, token: TokenRecord) -> None: ...

    def find_token_by_hash(self, token_hash: str) -> TokenRecord | None: ...

    def revoke_token(
        self, token_id: UUID, revoked_at: datetime, actor_id: UUID
    ) -> None: ...
