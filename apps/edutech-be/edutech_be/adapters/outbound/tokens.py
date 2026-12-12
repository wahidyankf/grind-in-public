"""Opaque tokens: random generation and hashing for storage."""

import base64
import hashlib
import secrets
from collections.abc import Callable

TOKEN_BYTES = 32


def generate_token(random_bytes: Callable[[int], bytes] = secrets.token_bytes) -> str:
    """Return a URL-safe random token, without padding."""
    # URL-safe base64 without padding, the same encoding secrets.token_urlsafe uses.
    raw = random_bytes(TOKEN_BYTES)
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def hash_token(token: str) -> str:
    """Return the SHA-256 hex digest of a token, for storage."""
    # Only the hash is stored, so a DB leak does not reveal usable tokens.
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
