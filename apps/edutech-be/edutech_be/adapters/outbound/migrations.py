"""Alembic configuration for the migrations directory."""

from pathlib import Path

from alembic.config import Config

# This file sits in edutech_be/adapters/outbound, so the app root is four levels up.
APP_ROOT = Path(__file__).resolve().parents[3]


def alembic_config(
    ini_path: Path = APP_ROOT / "alembic.ini",
    migrations_path: Path = APP_ROOT / "migrations",
) -> Config:
    """Return an Alembic config that points at the migrations directory."""
    # Absolute paths let tests and commands run from any directory.
    config = Config(str(ini_path))
    config.set_main_option("script_location", str(migrations_path))
    return config
