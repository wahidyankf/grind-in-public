Feature: Logging in to the knowledge base web app
  A visitor logs in on the log in page and sees who is signed in.

  # Behaviour: kb-web-login-ok
  Scenario: A valid login shows the signed-in home page
    Given an account exists for "ada@example.com" with password "correct horse battery"
    And a visitor is on the log in page
    When the visitor enters "ada@example.com" as Email and "correct horse battery" as Password and selects Log in
    Then the home page shows "Signed in as ada@example.com"

  # Behaviour: kb-web-login-fail
  Scenario: A wrong password shows the server message
    Given an account exists for "ada@example.com" with password "correct horse battery"
    And a visitor is on the log in page
    When the visitor enters "ada@example.com" as Email and "wrong password here" as Password and selects Log in
    Then an alert shows "Invalid email or password"

  # Behaviour: kb-web-login-invalid
  Scenario Outline: An invalid email or an empty password shows a validation error and sends no request
    Given a visitor is on the log in page
    When the visitor enters <email> as Email and <password> as Password and selects Log in
    Then the page shows "<message>"
    And no login request reaches the server

    Examples:
      | email             | password                | message             |
      | "not-an-email"    | "correct horse battery" | Enter a valid email |
      | "ada@example.com" | ""                      | Enter your password |
