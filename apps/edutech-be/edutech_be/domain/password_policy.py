"""Password rules with no hashing library or file. Length counts characters."""

# NIST SP 800-63B: at least 8 characters, support at least 64.
MIN_LENGTH = 8
MAX_LENGTH = 64


def is_acceptable_password(password: str, common_passwords: frozenset[str]) -> bool:
    """Return True when the length is allowed and the password is not common."""
    if not MIN_LENGTH <= len(password) <= MAX_LENGTH:
        return False
    return password.casefold() not in common_passwords
