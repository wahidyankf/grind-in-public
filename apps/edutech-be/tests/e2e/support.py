"""Helpers for the e2e tests: HTTP calls, server logs, and database checks."""

import os
import time
from collections.abc import Callable, Mapping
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
    """A running server: its base URL and the file its log is written to."""

    base_url: str
    log_path: Path

    def log_text(self) -> str:
        """Return the server log written so far."""
        return self.log_path.read_text(encoding="utf-8", errors="replace")


# The fixture that starts a server with the given environment overrides.
type StartServer = Callable[[Mapping[str, str | None] | None], LiveServer]


def wait_for_log(server: LiveServer, *fragments: str, seconds: float = 10.0) -> str:
    """Wait until every fragment appears in the server log, then return it."""
    # Uvicorn writes an unhandled error's traceback after it has sent the 500 response.
    deadline = time.monotonic() + seconds
    log = server.log_text()
    while time.monotonic() < deadline and not any(f in log for f in fragments):
        time.sleep(0.1)
        log = server.log_text()
    return log


def call(server: LiveServer, method: str, path: str, **kwargs: Any) -> httpx.Response:
    """Send one HTTP request to the live server."""
    return httpx.request(method, f"{server.base_url}{path}", timeout=10, **kwargs)


def configured_database_url() -> str:
    """Return DATABASE_URL, or the compose database URL when it is unset."""
    return os.environ.get("DATABASE_URL", DEFAULT_DATABASE_URL)


def database_engine(url: str | None = None) -> Engine:
    """Create an engine for the given URL, or for the configured one."""
    return create_engine(url or configured_database_url())


def unique_local_part(name: str) -> str:
    """Return an email local part that no earlier run used."""
    # Users cannot be deleted, so each run takes a fresh address from the scenario name.
    return f"{name}-{uuid4().hex[:12]}"


def token_lifetime_seconds(engine: Engine, raw_token: str) -> float:
    """Return the lifetime in seconds of a stored token."""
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
    """Move a token expiry back, as if that many seconds had passed."""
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
    """Count the users stored with this email."""
    with engine.connect() as connection:
        return connection.execute(
            text("SELECT count(*) FROM users WHERE email = :email"), {"email": email}
        ).scalar_one()
