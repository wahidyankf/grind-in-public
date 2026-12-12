"""Auth use cases: register, sign in, refresh, sign out, and current user."""

import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from functools import cache
from uuid import UUID

from edutech_be.application.ports import AuthStore
from edutech_be.domain.auth_model import TokenKind, TokenRecord, User
from edutech_be.domain.password_policy import is_acceptable_password

EMAIL_PATTERN = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
MAX_EMAIL_LENGTH = 254


class AuthError(Exception):
    """Base class for expected auth failures."""

    pass


# N818 waived: these error names are domain vocabulary used by the Gherkin specs.
class InvalidEmail(AuthError):  # noqa: N818
    """The email is malformed or too long."""

    pass


class WeakPassword(AuthError):  # noqa: N818
    """The password fails the password policy."""

    pass


class EmailTaken(AuthError):  # noqa: N818
    """The email is already registered."""

    pass


class InvalidCredentials(AuthError):  # noqa: N818
    """The email is unknown or the password is wrong."""

    # One error for unknown email and wrong password, so it does not leak which.
    pass


class InvalidToken(AuthError):  # noqa: N818
    """The token is unknown, expired, revoked, or of the wrong kind."""

    pass


@dataclass(frozen=True)
class TokenLifetimes:
    """How long access and refresh tokens live, in seconds."""

    access_token_ttl_seconds: int
    refresh_token_ttl_seconds: int


@dataclass(frozen=True)
class TokenPair:
    """The tokens issued by a login, and the access token expiry."""

    access_token: str
    refresh_token: str
    access_expires_in: int


@dataclass(frozen=True)
class AccessToken:
    """A new access token and its expiry in seconds."""

    token: str
    expires_in: int


@dataclass(frozen=True)
class AuthPorts:
    """What the auth service takes from outside.

    That is the clock, the id and token sources, the password and token hashing, and the
    common passwords. The composition root wires the real ones, and unit tests pass
    doubles so the logic stays deterministic.
    """

    now: Callable[[], datetime]
    new_id: Callable[[], UUID]
    new_token: Callable[[], str]
    hash_password: Callable[[str], str]
    verify_password: Callable[[str, str], bool]
    hash_token: Callable[[str], str]
    common_passwords: frozenset[str]


def register(store: AuthStore, ports: AuthPorts, email: str, password: str) -> str:
    """Register a user and return the normalized email."""
    normalized = _normalize_email(email)
    if not is_acceptable_password(password, ports.common_passwords):
        raise WeakPassword

    user = User(
        id=ports.new_id(),
        email=normalized,
        password_hash=ports.hash_password(password),
        created_at=ports.now(),
    )
    if not store.insert_user(user):
        raise EmailTaken
    return normalized


def login(
    store: AuthStore,
    ports: AuthPorts,
    lifetimes: TokenLifetimes,
    email: str,
    password: str,
) -> TokenPair:
    """Check the password, then issue an access and a refresh token."""
    now = ports.now()
    user = store.find_user_by_email(email.strip().lower())
    if user is None:
        # Hash anyway, so the response time does not reveal the email exists.
        ports.verify_password(_dummy_hash(ports.hash_password), password)
        raise InvalidCredentials
    if not ports.verify_password(user.password_hash, password):
        raise InvalidCredentials

    return TokenPair(
        access_token=_issue(
            store, ports, user.id, "access", lifetimes.access_token_ttl_seconds, now
        ),
        refresh_token=_issue(
            store, ports, user.id, "refresh", lifetimes.refresh_token_ttl_seconds, now
        ),
        access_expires_in=lifetimes.access_token_ttl_seconds,
    )


def refresh(
    store: AuthStore, ports: AuthPorts, lifetimes: TokenLifetimes, refresh_token: str
) -> AccessToken:
    """Issue a new access token from a valid refresh token."""
    now = ports.now()
    record = _find_active_token(store, ports, refresh_token, "refresh", now)
    if store.find_user_by_id(record.user_id) is None:
        raise InvalidToken

    token = _issue(
        store, ports, record.user_id, "access", lifetimes.access_token_ttl_seconds, now
    )
    return AccessToken(token=token, expires_in=lifetimes.access_token_ttl_seconds)


def logout(
    store: AuthStore, ports: AuthPorts, access_token: str, refresh_token: str
) -> None:
    """Revoke the access and refresh tokens of the same user."""
    now = ports.now()
    access = _find_active_token(store, ports, access_token, "access", now)
    refresh_record = _find_active_token(store, ports, refresh_token, "refresh", now)
    if access.user_id != refresh_record.user_id:
        raise InvalidToken

    store.revoke_token(access.id, now, access.user_id)
    store.revoke_token(refresh_record.id, now, access.user_id)


def get_current_user(store: AuthStore, ports: AuthPorts, access_token: str) -> User:
    """Return the user that owns a valid access token."""
    record = _find_active_token(store, ports, access_token, "access", ports.now())
    user = store.find_user_by_id(record.user_id)
    if user is None:
        raise InvalidToken
    return user


def _normalize_email(email: str) -> str:
    normalized = email.strip().lower()
    if len(normalized) > MAX_EMAIL_LENGTH or not EMAIL_PATTERN.fullmatch(normalized):
        raise InvalidEmail
    return normalized


def _issue(
    store: AuthStore,
    ports: AuthPorts,
    user_id: UUID,
    kind: TokenKind,
    ttl_seconds: int,
    now: datetime,
) -> str:
    token = ports.new_token()
    store.insert_token(
        TokenRecord(
            id=ports.new_id(),
            user_id=user_id,
            kind=kind,
            token_hash=ports.hash_token(token),
            expires_at=now + timedelta(seconds=ttl_seconds),
            revoked_at=None,
        )
    )
    return token


def _find_active_token(
    store: AuthStore, ports: AuthPorts, raw_token: str, kind: TokenKind, now: datetime
) -> TokenRecord:
    record = store.find_token_by_hash(ports.hash_token(raw_token))
    if (
        record is None
        or record.kind != kind
        or record.revoked_at is not None
        or record.expires_at <= now
    ):
        raise InvalidToken
    return record


@cache
def _dummy_hash(hash_password: Callable[[str], str]) -> str:
    return hash_password("not-a-real-password")
