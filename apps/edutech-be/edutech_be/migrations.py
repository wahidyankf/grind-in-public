from pathlib import Path

from alembic.config import Config

APP_ROOT = Path(__file__).resolve().parents[1]


def alembic_config(
    ini_path: Path = APP_ROOT / "alembic.ini",
    migrations_path: Path = APP_ROOT / "migrations",
) -> Config:
    # Absolute paths let tests and commands run from any directory.
    config = Config(str(ini_path))
    config.set_main_option("script_location", str(migrations_path))
    return config
