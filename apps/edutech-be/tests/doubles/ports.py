"""Test doubles for the clock, the ids, the tokens, and the auth ports."""

from collections.abc import Callable
from datetime import datetime, timedelta
from uuid import UUID

from edutech_be.adapters.outbound.argon2_passwords import hash_password, verify_password
from edutech_be.adapters.outbound.tokens import hash_token
from edutech_be.application.auth import AuthPorts


class ManualClock:
    """A clock that only moves when a test advances it."""

    def __init__(self, start: datetime) -> None:
        """Start the clock at the given time."""
        self.current = start

    def __call__(self) -> datetime:
        """Return the current fake time."""
        return self.current

    def advance(self, seconds: int) -> None:
        """Move the clock forward by the given number of seconds."""
        self.current += timedelta(seconds=seconds)


class SequentialIds:
    """Hands out UUIDs 1, 2, 3, so no id repeats within one test."""

    def __init__(self) -> None:
        """Start the id counter at zero."""
        self._last = 0

    def __call__(self) -> UUID:
        """Return the next fake id."""
        self._last += 1
        return UUID(int=self._last)


class SequentialTokens:
    """Hands out distinct raw tokens, so each issued token has its own hash."""

    def __init__(self) -> None:
        """Start the token counter at zero."""
        self._last = 0

    def __call__(self) -> str:
        """Return the next fake token."""
        self._last += 1
        return f"raw-token-{self._last}"


def ports_with_clock(
    now: Callable[[], datetime], common_passwords: frozenset[str] = frozenset()
) -> AuthPorts:
    """Build AuthPorts with the given clock, fake ids and tokens, and real hashing."""
    return AuthPorts(
        now=now,
        new_id=SequentialIds(),
        new_token=SequentialTokens(),
        hash_password=hash_password,
        verify_password=verify_password,
        hash_token=hash_token,
        common_passwords=common_passwords,
    )
