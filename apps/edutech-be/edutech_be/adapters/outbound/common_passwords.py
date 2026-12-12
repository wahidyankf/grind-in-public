"""Reads the common-password list from its file. The policy is in the domain."""

from pathlib import Path
from typing import Protocol

COMMON_PASSWORDS_PATH = Path(__file__).with_name("common_passwords.txt")


class TextSource(Protocol):
    """Anything that yields a file's text, so a unit test can pass a double."""

    def read_text(self, encoding: str) -> str:
        """Return the file's text in the given encoding."""
        ...


def load_common_passwords(source: TextSource = COMMON_PASSWORDS_PATH) -> frozenset[str]:
    """Load the common passwords, casefolded, skipping blank lines."""
    lines = source.read_text(encoding="utf-8").splitlines()
    return frozenset(line.casefold() for line in lines if line)
