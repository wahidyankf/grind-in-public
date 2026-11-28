Feature: Service configuration
  Operators choose the database address and the token lifetimes through environment variables.

  # Behaviour: eb-config-db
  Scenario: The database URL defaults to the local compose database and is set by DATABASE_URL
    Given the environment does not set DATABASE_URL
    When the service starts
    Then the service uses the database address "postgresql+psycopg://edutech_be:edutech_be@localhost:5432/edutech_be"
    Given the environment sets DATABASE_URL to "postgresql+psycopg://u:p@db:5432/other"
    When the service starts
    Then the service uses the database address "postgresql+psycopg://u:p@db:5432/other"

  # Behaviour: eb-config-ttl
  Scenario: Token lifetimes default to 15 minutes and 7 days and are set by environment variables
    Given the environment does not set ACCESS_TOKEN_TTL_SECONDS or REFRESH_TOKEN_TTL_SECONDS
    When a caller logs in with a valid account
    Then the access token lasts 900 seconds (15 minutes)
    And the refresh token lasts 604800 seconds (7 days)
    Given the environment sets ACCESS_TOKEN_TTL_SECONDS to "60" and REFRESH_TOKEN_TTL_SECONDS to "3600"
    When a caller logs in with a valid account
    Then the access token lasts 60 seconds
    And the refresh token lasts 3600 seconds
