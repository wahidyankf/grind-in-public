import pytest

from edutech_be.domain.password_policy import is_acceptable_password

COMMON = frozenset({"password", "12345678", "qwerty123"})


def test_password_shorter_than_8_characters_is_rejected() -> None:
    assert is_acceptable_password("abcdefg", COMMON) is False


def test_password_of_8_characters_is_accepted() -> None:
    assert is_acceptable_password("abcdefgh", COMMON) is True


def test_password_of_64_characters_is_accepted() -> None:
    assert is_acceptable_password("a" * 64, COMMON) is True


def test_password_longer_than_64_characters_is_rejected() -> None:
    assert is_acceptable_password("a" * 65, COMMON) is False


def test_length_counts_characters_not_bytes() -> None:
    # 8 characters, but 24 bytes in UTF-8.
    assert is_acceptable_password("日本語のパスワード", COMMON) is True


def test_spaces_and_symbols_are_allowed() -> None:
    assert is_acceptable_password("        ", COMMON) is True
    assert is_acceptable_password("!@#$%^&*", COMMON) is True


@pytest.mark.parametrize("password", ["password", "12345678", "PASSWORD", "Qwerty123"])
def test_common_passwords_are_rejected_ignoring_case(password: str) -> None:
    assert is_acceptable_password(password, COMMON) is False
