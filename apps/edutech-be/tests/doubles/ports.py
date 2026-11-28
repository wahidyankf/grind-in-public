from collections.abc import Callable
from datetime import datetime, timedelta
from uuid import UUID

from edutech_be.auth import AuthPorts


class ManualClock:
    """A clock that only moves when a test advances it."""

    def __init__(self, start: datetime) -> None:
        self.current = start

    def __call__(self) -> datetime:
        return self.current

    def advance(self, seconds: int) -> None:
        self.current += timedelta(seconds=seconds)


class SequentialIds:
    """Hands out UUIDs 1, 2, 3, so no id repeats within one test."""

    def __init__(self) -> None:
        self._last = 0

    def __call__(self) -> UUID:
        self._last += 1
        return UUID(int=self._last)


class SequentialTokens:
    """Hands out distinct raw tokens, so each issued token has its own hash."""

    def __init__(self) -> None:
        self._last = 0

    def __call__(self) -> str:
        self._last += 1
        return f"raw-token-{self._last}"


def ports_with_clock(
    now: Callable[[], datetime], common_passwords: frozenset[str] = frozenset()
) -> AuthPorts:
    return AuthPorts(
        now=now,
        new_id=SequentialIds(),
        new_token=SequentialTokens(),
        common_passwords=common_passwords,
    )
