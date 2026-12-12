from edutech_be.adapters.outbound.tokens import TOKEN_BYTES, generate_token, hash_token


def test_generated_tokens_are_long_and_unique() -> None:
    # The default random source is the real one; no fake is injected.
    tokens = [generate_token() for _ in range(5)]

    # 32 random bytes, base64url without padding
    assert all(len(token) >= 43 for token in tokens)
    assert len(set(tokens)) == len(tokens)


def test_generated_token_is_url_safe_base64_without_padding() -> None:
    token = generate_token(lambda size: bytes(range(size)))

    assert len(token) == 43
    assert "=" not in token
    assert set(token) <= set(
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    )


def test_generated_token_asks_for_the_token_size_and_encodes_what_it_gets() -> None:
    requested: list[int] = []

    def fake_random_bytes(size: int) -> bytes:
        requested.append(size)
        return b"\x00" * size

    token = generate_token(fake_random_bytes)

    assert requested == [TOKEN_BYTES]
    assert token == "A" * 43


def test_different_random_bytes_give_different_tokens() -> None:
    first = generate_token(lambda size: b"\x01" * size)
    second = generate_token(lambda size: b"\x02" * size)

    assert first != second


def test_hash_is_64_hex_characters() -> None:
    token_hash = hash_token("some-token")

    assert len(token_hash) == 64
    assert set(token_hash) <= set("0123456789abcdef")


def test_hash_is_stable_for_the_same_token() -> None:
    assert hash_token("some-token") == hash_token("some-token")


def test_hash_differs_from_the_raw_token() -> None:
    token = generate_token(lambda size: b"\x03" * size)

    assert hash_token(token) != token
    assert token not in hash_token(token)
