Feature: Logging in
  A registered user logs in with an email address and a password to receive a bearer token.

  # Behaviour: kb-be-login-ok
  Scenario: Logging in returns a bearer token, its lifetime and the user
    Given the API uses its default token lifetime
    And an account exists for "ada@example.com" with password "correct horse battery"
    When a caller logs in as "ada@example.com" with password "correct horse battery"
    Then the response status is 200
    And the response body has an access token
    And the response body shows token type "bearer"
    And the response body shows expiresIn 900
    And the response body shows the user with an id and the email "ada@example.com"

  # Behaviour: kb-be-login-fail
  Scenario Outline: Every login failure returns the same 401
    Given an account exists for "ada@example.com" with password "correct horse battery"
    When a caller logs in as <email> with password <password>
    Then the response status is 401
    And the response body shows message "Invalid email or password"

    Examples:
      | email                | password                |
      | "ada@example.com"    | "wrong password here"   |
      | "nobody@example.com" | "correct horse battery" |

  # Behaviour: kb-be-login-body
  Scenario: Logging in with a body that misses fields returns 422
    When a caller logs in with a body that has no password
    Then the response status is 422
    And the response body shows message "Invalid request body"
