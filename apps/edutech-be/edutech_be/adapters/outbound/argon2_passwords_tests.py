from edutech_be.adapters.outbound.argon2_passwords import hash_password, verify_password


def test_verify_accepts_the_password_it_hashed() -> None:
    password_hash = hash_password("correct horse")

    assert verify_password(password_hash, "correct horse") is True


def test_verify_rejects_a_wrong_password() -> None:
    password_hash = hash_password("correct horse")

    assert verify_password(password_hash, "wrong horse") is False


def test_hash_does_not_contain_the_plain_password() -> None:
    password_hash = hash_password("correct horse")

    assert "correct horse" not in password_hash
