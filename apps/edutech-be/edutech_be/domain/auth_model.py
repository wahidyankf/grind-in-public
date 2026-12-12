"""Auth records the domain works with: plain values, no storage or framework types."""

from dataclasses import dataclass
from datetime import datetime
from typing import Literal
from uuid import UUID

TokenKind = Literal["access", "refresh"]


@dataclass(frozen=True)
class User:
    """A registered user. The password is stored only as a hash."""

    id: UUID
    email: str
    password_hash: str
    created_at: datetime


@dataclass(frozen=True)
class TokenRecord:
    """A stored token. Only the hash of the raw token is kept."""

    id: UUID
    user_id: UUID
    kind: TokenKind
    token_hash: str
    expires_at: datetime
    revoked_at: datetime | None
