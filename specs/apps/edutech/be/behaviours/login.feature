Feature: Logging in
  A registered user logs in with an email address and a password to receive tokens.

  # Behaviour: eb-login-ok
  Scenario: Logging in returns bearer tokens and an expiry
    Given the service uses its default token lifetimes
    And an account exists for "ada@example.com" with password "correct horse battery"
    When a caller logs in as "ada@example.com" with password "correct horse battery"
    Then the response status is 200
    And the response body has an access token and a refresh token
    And the response body shows token type "bearer"
    And the response body shows expires_in 900

  # Behaviour: eb-login-fail
  Scenario Outline: Every login failure returns the same 401
    Given an account exists for "ada@example.com" with password "correct horse battery"
    When a caller logs in as <email> with password <password>
    Then the response status is 401
    And the response body shows detail "Invalid email or password"
    And the response has header WWW-Authenticate "Bearer"

    Examples:
      | email                | password                |
      | "ada@example.com"    | "wrong password here"   |
      | "nobody@example.com" | "correct horse battery" |
      | "not-an-email"       | "correct horse battery" |
