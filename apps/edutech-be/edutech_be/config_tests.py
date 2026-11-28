from edutech_be.config import (
    DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
    DEFAULT_DATABASE_URL,
    DEFAULT_REFRESH_TOKEN_TTL_SECONDS,
    build_settings,
    settings_from_environment,
)


# @scenario specs/apps/edutech/be/behaviours/configuration.feature: The database URL defaults to the local compose database and is set by DATABASE_URL
def test_database_url_defaults_to_local_compose_database() -> None:
    settings = build_settings({})

    assert settings.database_url == DEFAULT_DATABASE_URL


# @scenario specs/apps/edutech/be/behaviours/configuration.feature: The database URL defaults to the local compose database and is set by DATABASE_URL
def test_database_url_comes_from_env() -> None:
    settings = build_settings(
        {"DATABASE_URL": "postgresql+psycopg://u:p@db:5432/other"}
    )

    assert settings.database_url == "postgresql+psycopg://u:p@db:5432/other"


# @scenario specs/apps/edutech/be/behaviours/configuration.feature: Token lifetimes default to 15 minutes and 7 days and are set by environment variables
def test_token_ttls_default_to_15_minutes_and_7_days() -> None:
    settings = build_settings({})

    assert settings.access_token_ttl_seconds == DEFAULT_ACCESS_TOKEN_TTL_SECONDS == 900
    assert (
        settings.refresh_token_ttl_seconds
        == DEFAULT_REFRESH_TOKEN_TTL_SECONDS
        == 604800
    )


# @scenario specs/apps/edutech/be/behaviours/configuration.feature: Token lifetimes default to 15 minutes and 7 days and are set by environment variables
def test_token_ttls_come_from_env() -> None:
    settings = build_settings(
        {
            "ACCESS_TOKEN_TTL_SECONDS": "60",
            "REFRESH_TOKEN_TTL_SECONDS": "3600",
        }
    )

    assert settings.access_token_ttl_seconds == 60
    assert settings.refresh_token_ttl_seconds == 3600


def test_settings_from_environment_reads_the_mapping_it_is_given() -> None:
    settings = settings_from_environment({"ACCESS_TOKEN_TTL_SECONDS": "120"})

    assert settings.access_token_ttl_seconds == 120
    assert settings.database_url == DEFAULT_DATABASE_URL
