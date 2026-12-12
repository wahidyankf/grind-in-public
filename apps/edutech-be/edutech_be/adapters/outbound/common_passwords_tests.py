"""Tests for loading the common password list."""

from edutech_be.adapters.outbound.common_passwords import load_common_passwords


class FakeTextFile:
    """A TextSource double that returns fixed text instead of reading a file."""

    def __init__(self, text: str) -> None:
        """Hold the text that the fake file returns."""
        self._text = text

    def read_text(self, encoding: str) -> str:
        """Return the fake text."""
        return self._text


def test_load_common_passwords_casefolds_and_skips_blank_lines() -> None:
    """Loading casefolds each line and skips blank ones."""
    source = FakeTextFile("Password\n\nQwerty123\n12345678\n")

    assert load_common_passwords(source) == frozenset(
        {"password", "qwerty123", "12345678"}
    )
