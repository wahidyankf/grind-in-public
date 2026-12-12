"""Tests for the Argon2 password hashing."""

from edutech_be.adapters.outbound.argon2_passwords import hash_password, verify_password


def test_verify_accepts_the_password_it_hashed() -> None:
    """A hashed password verifies against itself."""
    password_hash = hash_password("correct horse")

    assert verify_password(password_hash, "correct horse") is True


def test_verify_rejects_a_wrong_password() -> None:
    """A different password fails verification."""
    password_hash = hash_password("correct horse")

    assert verify_password(password_hash, "wrong horse") is False


def test_hash_does_not_contain_the_plain_password() -> None:
    """The hash does not contain the plain password."""
    password_hash = hash_password("correct horse")

    assert "correct horse" not in password_hash
