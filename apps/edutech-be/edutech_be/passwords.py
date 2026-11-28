from pathlib import Path
from typing import Protocol

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

# NIST SP 800-63B: at least 8 characters, support at least 64.
MIN_LENGTH = 8
MAX_LENGTH = 64

COMMON_PASSWORDS_PATH = Path(__file__).with_name("common_passwords.txt")

_hasher = PasswordHasher()


class TextSource(Protocol):
    """Anything that yields a file's text, so a unit test can pass a double."""

    def read_text(self, encoding: str) -> str: ...


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False


def load_common_passwords(source: TextSource = COMMON_PASSWORDS_PATH) -> frozenset[str]:
    lines = source.read_text(encoding="utf-8").splitlines()
    return frozenset(line.casefold() for line in lines if line)


def is_acceptable_password(password: str, common_passwords: frozenset[str]) -> bool:
    if not MIN_LENGTH <= len(password) <= MAX_LENGTH:
        return False
    return password.casefold() not in common_passwords
