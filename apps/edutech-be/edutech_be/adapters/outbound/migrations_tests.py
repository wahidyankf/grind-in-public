"""Tests for the Alembic configuration."""

from pathlib import Path

from edutech_be.adapters.outbound.migrations import alembic_config


def test_alembic_config_points_at_the_given_migrations_directory() -> None:
    """The config points at the migrations directory it is given."""
    # A missing ini file is read as empty, so this test touches no real config.
    config = alembic_config(
        ini_path=Path("no-such-alembic.ini"),
        migrations_path=Path("/srv/edutech/migrations"),
    )

    assert config.get_main_option("script_location") == "/srv/edutech/migrations"
