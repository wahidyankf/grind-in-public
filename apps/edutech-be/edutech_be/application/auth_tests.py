from datetime import UTC, datetime

import pytest

from edutech_be.adapters.outbound.argon2_passwords import verify_password
from edutech_be.adapters.outbound.tokens import hash_token
from edutech_be.application import auth
from edutech_be.application.auth import (
    AuthPorts,
    EmailTaken,
    InvalidCredentials,
    InvalidEmail,
    InvalidToken,
    TokenLifetimes,
    WeakPassword,
)
from edutech_be.config import (
    DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
    DEFAULT_REFRESH_TOKEN_TTL_SECONDS,
)
from tests.doubles.fake_store import FakeAuthStore
from tests.doubles.ports import ManualClock, ports_with_clock

NOW = datetime(2026, 10, 15, 12, 0, tzinfo=UTC)
SETTINGS = TokenLifetimes(
    access_token_ttl_seconds=DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
    refresh_token_ttl_seconds=DEFAULT_REFRESH_TOKEN_TTL_SECONDS,
)
PASSWORD = "correct horse"
COMMON = frozenset({"password"})


def _ports(clock: ManualClock | None = None) -> AuthPorts:
    return ports_with_clock(clock or ManualClock(NOW), COMMON)


def _register_and_login(store: FakeAuthStore, ports: AuthPorts) -> auth.TokenPair:
    auth.register(store, ports, "a@example.com", PASSWORD)
    return auth.login(store, ports, SETTINGS, "a@example.com", PASSWORD)


def test_register_stores_normalized_email_and_hashed_password() -> None:
    store = FakeAuthStore()

    auth.register(store, _ports(), "  Alice@Example.COM ", PASSWORD)

    (user,) = store.users.values()
    assert user.email == "alice@example.com"
    assert user.password_hash != PASSWORD
    assert verify_password(user.password_hash, PASSWORD)


def test_register_returns_the_normalized_email() -> None:
    email = auth.register(FakeAuthStore(), _ports(), "  Alice@Example.COM ", PASSWORD)

    assert email == "alice@example.com"


def test_register_with_taken_email_raises_and_creates_no_second_user() -> None:
    store = FakeAuthStore()
    ports = _ports()
    auth.register(store, ports, "a@example.com", PASSWORD)

    with pytest.raises(EmailTaken):
        auth.register(store, ports, "A@example.com", "another password")

    assert len(store.users) == 1


def test_register_rejects_malformed_email() -> None:
    with pytest.raises(InvalidEmail):
        auth.register(FakeAuthStore(), _ports(), "not-an-email", PASSWORD)


def test_register_rejects_email_longer_than_254_characters() -> None:
    long_email = "a" * 250 + "@example.com"

    with pytest.raises(InvalidEmail):
        auth.register(FakeAuthStore(), _ports(), long_email, PASSWORD)


def test_register_rejects_short_password() -> None:
    with pytest.raises(WeakPassword):
        auth.register(FakeAuthStore(), _ports(), "a@example.com", "short")


def test_register_rejects_common_password() -> None:
    with pytest.raises(WeakPassword):
        auth.register(FakeAuthStore(), _ports(), "a@example.com", "password")


def test_login_returns_access_and_refresh_tokens() -> None:
    pair = _register_and_login(FakeAuthStore(), _ports())

    assert pair.access_token and pair.refresh_token  # noqa: PT018 one contract, kept as one assert
    assert pair.access_expires_in == SETTINGS.access_token_ttl_seconds


def test_login_stores_only_token_hashes() -> None:
    store = FakeAuthStore()

    pair = _register_and_login(store, _ports())

    assert pair.access_token not in store.tokens
    assert hash_token(pair.access_token) in store.tokens
    assert hash_token(pair.refresh_token) in store.tokens


def test_login_with_unknown_email_refuses_without_issuing_tokens() -> None:
    store = FakeAuthStore()
    auth.register(store, _ports(), "a@example.com", PASSWORD)

    with pytest.raises(InvalidCredentials):
        auth.login(store, _ports(), SETTINGS, "nobody@example.com", PASSWORD)

    assert len(store.tokens) == 0


def test_login_with_wrong_password_refuses_without_issuing_tokens() -> None:
    store = FakeAuthStore()
    auth.register(store, _ports(), "a@example.com", PASSWORD)

    with pytest.raises(InvalidCredentials):
        auth.login(store, _ports(), SETTINGS, "a@example.com", "wrong password")

    assert len(store.tokens) == 0


def test_current_user_from_valid_access_token() -> None:
    store = FakeAuthStore()
    ports = _ports()
    pair = _register_and_login(store, ports)

    user = auth.get_current_user(store, ports, pair.access_token)

    assert user.email == "a@example.com"


def test_refresh_token_cannot_be_used_as_access_token() -> None:
    store = FakeAuthStore()
    ports = _ports()
    pair = _register_and_login(store, ports)

    with pytest.raises(InvalidToken):
        auth.get_current_user(store, ports, pair.refresh_token)


def test_access_token_expires_after_its_ttl() -> None:
    store = FakeAuthStore()
    clock = ManualClock(NOW)
    pair = _register_and_login(store, _ports(clock))

    clock.advance(SETTINGS.access_token_ttl_seconds + 1)

    with pytest.raises(InvalidToken):
        auth.get_current_user(store, _ports(clock), pair.access_token)


def test_refresh_returns_a_new_working_access_token() -> None:
    store = FakeAuthStore()
    ports = _ports()
    pair = _register_and_login(store, ports)

    new_access = auth.refresh(store, ports, SETTINGS, pair.refresh_token)

    assert (
        auth.get_current_user(store, ports, new_access.token).email == "a@example.com"
    )
    assert new_access.expires_in == SETTINGS.access_token_ttl_seconds


def test_refresh_with_expired_token_fails() -> None:
    store = FakeAuthStore()
    clock = ManualClock(NOW)
    pair = _register_and_login(store, _ports(clock))

    clock.advance(SETTINGS.refresh_token_ttl_seconds + 1)

    with pytest.raises(InvalidToken):
        auth.refresh(store, _ports(clock), SETTINGS, pair.refresh_token)


def test_refresh_with_access_token_fails() -> None:
    store = FakeAuthStore()
    ports = _ports()
    pair = _register_and_login(store, ports)

    with pytest.raises(InvalidToken):
        auth.refresh(store, ports, SETTINGS, pair.access_token)


def test_refresh_with_unknown_token_fails() -> None:
    with pytest.raises(InvalidToken):
        auth.refresh(FakeAuthStore(), _ports(), SETTINGS, "never-issued")


def test_refresh_fails_when_the_user_row_is_gone() -> None:
    store = FakeAuthStore()
    ports = _ports()
    pair = _register_and_login(store, ports)
    store.users.clear()

    with pytest.raises(InvalidToken):
        auth.refresh(store, ports, SETTINGS, pair.refresh_token)


def test_current_user_fails_when_the_user_row_is_gone() -> None:
    store = FakeAuthStore()
    ports = _ports()
    pair = _register_and_login(store, ports)
    store.users.clear()

    with pytest.raises(InvalidToken):
        auth.get_current_user(store, ports, pair.access_token)


def test_logout_revokes_both_tokens() -> None:
    store = FakeAuthStore()
    ports = _ports()
    pair = _register_and_login(store, ports)

    auth.logout(store, ports, pair.access_token, pair.refresh_token)

    with pytest.raises(InvalidToken):
        auth.get_current_user(store, ports, pair.access_token)
    with pytest.raises(InvalidToken):
        auth.refresh(store, ports, SETTINGS, pair.refresh_token)


def test_logout_with_another_users_refresh_token_fails() -> None:
    store = FakeAuthStore()
    ports = _ports()
    alice = _register_and_login(store, ports)
    auth.register(store, ports, "b@example.com", "another password")
    bob = auth.login(store, ports, SETTINGS, "b@example.com", "another password")

    with pytest.raises(InvalidToken):
        auth.logout(store, ports, alice.access_token, bob.refresh_token)


def test_logout_with_an_access_token_in_the_refresh_slot_fails() -> None:
    store = FakeAuthStore()
    ports = _ports()
    pair = _register_and_login(store, ports)

    with pytest.raises(InvalidToken):
        auth.logout(store, ports, pair.access_token, pair.access_token)
