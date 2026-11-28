Feature: API configuration
  Operators set the database address, signing secret, token lifetime, and port through environment variables.

  # Behaviour: kb-be-config-defaults
  Scenario: Startup settings default to local values and are read from the environment
    Given the environment sets none of DATABASE_URL, JWT_SECRET, ACCESS_TOKEN_TTL_SECONDS or PORT
    When the API starts
    Then the API uses the database address "postgresql://knowledge_base_be:knowledge_base_be@localhost:5232/knowledge_base_be"
    And the API listens on port 8200
    And the API signs tokens with the development-only secret
    And access tokens last 900 seconds
    Given the environment sets DATABASE_URL to "postgresql://db:5432/other", JWT_SECRET to a secret of 32 characters, PORT to "9000" and ACCESS_TOKEN_TTL_SECONDS to "60"
    When the API starts
    Then the API uses the database address "postgresql://db:5432/other"
    And the API listens on port 9000
    And the API signs tokens with the secret it was given
    And access tokens last 60 seconds

  # Behaviour: kb-be-config-invalid
  Scenario Outline: A non-integer or non-positive PORT or token lifetime stops startup with an error
    Given the environment sets <variable> to <value>
    When the API starts
    Then startup stops with the error "<variable> must be a positive integer"

    Examples:
      | variable                 | value |
      | PORT                     | "abc" |
      | PORT                     | "0"   |
      | ACCESS_TOKEN_TTL_SECONDS | "0"   |
      | ACCESS_TOKEN_TTL_SECONDS | "1.5" |

  # Behaviour: kb-be-config-prod
  Scenario Outline: Production refuses to start without a JWT_SECRET of at least 32 characters
    Given the environment sets NODE_ENV to "production" and <secret>
    When the API starts
    Then startup stops with the error "JWT_SECRET must be at least 32 characters in production"

    Examples:
      | secret                           |
      | JWT_SECRET is not set            |
      | JWT_SECRET is 31 characters long |
