"""Settings read from the environment, with defaults for local runs."""

import os
from collections.abc import Mapping
from dataclasses import dataclass

# Matches the defaults in compose.edutech.yaml, so db:up works without setup.
DEFAULT_DATABASE_URL = (
    "postgresql+psycopg://edutech_be:edutech_be@localhost:5432/edutech_be"
)

# Short access tokens limit the harm from a leak; refresh tokens keep users signed in.
DEFAULT_ACCESS_TOKEN_TTL_SECONDS = 900
DEFAULT_REFRESH_TOKEN_TTL_SECONDS = 604800


@dataclass(frozen=True)
class Settings:
    """Runtime settings for the service."""

    database_url: str
    access_token_ttl_seconds: int
    refresh_token_ttl_seconds: int


def build_settings(env: Mapping[str, str]) -> Settings:
    """Build Settings from a mapping of environment variables."""
    return Settings(
        database_url=env.get("DATABASE_URL", DEFAULT_DATABASE_URL),
        access_token_ttl_seconds=int(
            env.get("ACCESS_TOKEN_TTL_SECONDS", DEFAULT_ACCESS_TOKEN_TTL_SECONDS)
        ),
        refresh_token_ttl_seconds=int(
            env.get("REFRESH_TOKEN_TTL_SECONDS", DEFAULT_REFRESH_TOKEN_TTL_SECONDS)
        ),
    )


def settings_from_environment(environ: Mapping[str, str] = os.environ) -> Settings:
    """Build Settings from the process environment."""
    # The default refers to the process environment. Only a call reads it.
    return build_settings(environ)
