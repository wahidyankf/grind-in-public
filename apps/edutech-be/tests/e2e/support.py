import os
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from uuid import uuid4

import httpx
from sqlalchemy import Engine, create_engine, text

from edutech_be.adapters.outbound.tokens import hash_token
from edutech_be.config import DEFAULT_DATABASE_URL


@dataclass(frozen=True)
class LiveServer:
    base_url: str
    log_path: Path

    def log_text(self) -> str:
        return self.log_path.read_text(encoding="utf-8", errors="replace")


def wait_for_log(server: LiveServer, *fragments: str, seconds: float = 10.0) -> str:
    # Uvicorn writes an unhandled error's traceback after it has sent the 500 response.
    deadline = time.monotonic() + seconds
    log = server.log_text()
    while time.monotonic() < deadline and not any(f in log for f in fragments):
        time.sleep(0.1)
        log = server.log_text()
    return log


def call(server: LiveServer, method: str, path: str, **kwargs: Any) -> httpx.Response:
    return httpx.request(method, f"{server.base_url}{path}", timeout=10, **kwargs)


def configured_database_url() -> str:
    return os.environ.get("DATABASE_URL", DEFAULT_DATABASE_URL)


def database_engine(url: str | None = None) -> Engine:
    return create_engine(url or configured_database_url())


def unique_local_part(name: str) -> str:
    # Users cannot be deleted, so each run takes a fresh address from the scenario name.
    return f"{name}-{uuid4().hex[:12]}"


def token_lifetime_seconds(engine: Engine, raw_token: str) -> float:
    with engine.connect() as connection:
        row = connection.execute(
            text(
                "SELECT expires_at, created_at FROM auth_tokens "
                "WHERE token_hash = :token_hash"
            ),
            {"token_hash": hash_token(raw_token)},
        ).one()
    return (row.expires_at - row.created_at).total_seconds()


def rewind_token_expiry(engine: Engine, raw_token: str, seconds: int) -> None:
    # Moves the expiry back, as if that many seconds had passed since issue.
    with engine.begin() as connection:
        connection.execute(
            text(
                "UPDATE auth_tokens "
                "SET expires_at = expires_at - (:seconds * interval '1 second') "
                "WHERE token_hash = :token_hash"
            ),
            {"seconds": seconds, "token_hash": hash_token(raw_token)},
        )


def user_count(engine: Engine, email: str) -> int:
    with engine.connect() as connection:
        return connection.execute(
            text("SELECT count(*) FROM users WHERE email = :email"), {"email": email}
        ).scalar_one()
