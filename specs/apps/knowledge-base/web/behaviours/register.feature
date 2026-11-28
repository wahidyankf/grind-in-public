Feature: Registering in the knowledge base web app
  A visitor fills in the register form. Bad input is caught before a request is sent,
  and the server's refusal of a registration is shown.

  # Behaviour: kb-web-register-ok
  Scenario: A valid registration sends the user to the log in page
    Given a visitor is on the register page
    When the visitor enters "ada@example.com" as Email and "correct horse battery" as Password and selects Register
    Then the log in page opens

  # Behaviour: kb-web-register-invalid
  Scenario Outline: An invalid email or a password outside 8 to 64 characters shows a validation error and sends no request
    Given a visitor is on the register page
    When the visitor enters <email> as Email and <password> as Password and selects Register
    Then the page shows "<message>"
    And no registration request reaches the server

    Examples:
      | email             | password                                                            | message                                |
      | "not-an-email"    | "correct horse battery"                                             | Enter a valid email                    |
      | "ada@example.com" | "abcdefg"                                                           | Password must be at least 8 characters |
      | "ada@example.com" | "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" | Password must be at most 64 characters |

  # Behaviour: kb-web-register-server
  Scenario Outline: A server rejection of the registration shows the server message
    Given a visitor is on the register page
    And an account exists for "ada@example.com"
    When the visitor enters <email> as Email and <password> as Password and selects Register
    Then an alert shows "<message>"

    Examples:
      | email               | password                | message                                                       |
      | "ada@example.com"   | "correct horse battery" | Email is already registered                                   |
      | "grace@example.com" | "password"              | Password must be 8 to 64 characters and not a common password |
