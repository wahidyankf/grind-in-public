Feature: Current session
  A signed-in user reads their own details, renews the access token, and logs out.

  # Behaviour: eb-me-ok
  Scenario: The current user is returned for a valid access token
    Given a user is signed in as "ada@example.com"
    When a caller sends GET /auth/me with the access token
    Then the response status is 200
    And the response body shows an id and the email "ada@example.com"

  # Behaviour: eb-me-missing
  Scenario Outline: A missing or invalid access token is refused with a bearer challenge
    Given a user is signed in as "ada@example.com"
    When a caller sends GET /auth/me with <token>
    Then the response status is 401
    And the response has header WWW-Authenticate "Bearer"

    Examples:
      | token            |
      | no token         |
      | an invalid token |

  # Behaviour: eb-me-refresh
  Scenario: A refresh token cannot be used as an access token
    Given a user is signed in as "ada@example.com"
    When a caller sends GET /auth/me with the refresh token
    Then the response status is 401

  # Behaviour: eb-me-expired
  Scenario: An access token stops working after its lifetime
    Given a user is signed in as "ada@example.com"
    And 900 seconds have passed since the access token was issued
    When a caller sends GET /auth/me with the access token
    Then the response status is 401

  # Behaviour: eb-refresh-ok
  Scenario: A refresh token yields a new access token
    Given a user is signed in as "ada@example.com"
    When a caller sends POST /auth/refresh with the refresh token
    Then the response status is 200
    And the response body has a new access token and expires_in 900
    And GET /auth/me with the new access token returns 200

  # Behaviour: eb-refresh-bad
  Scenario Outline: A bad, expired or access-type token is refused at refresh
    Given a user is signed in as "ada@example.com"
    When a caller sends POST /auth/refresh with <token>
    Then the response status is 401

    Examples:
      | token                    |
      | an unknown token         |
      | an expired refresh token |
      | an access token          |

  # Behaviour: eb-logout
  Scenario: Logging out revokes both tokens
    Given a user is signed in as "ada@example.com"
    And another user is signed in as "bob@example.com"
    When a caller logs out with the access token and bob's refresh token
    Then the response status is 401
    When a caller logs out with the access token and the refresh token
    Then the response status is 204
    And GET /auth/me with the access token returns 401
    And POST /auth/refresh with the refresh token returns 401
