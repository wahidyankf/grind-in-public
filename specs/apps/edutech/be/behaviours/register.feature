Feature: Registering an account
  A new visitor creates an account with an email address and a password.

  # Behaviour: eb-register-ok
  Scenario: Registering a new user returns 201 with the normalized email
    Given no account exists for "ada@example.com"
    When a caller registers with email "  Ada@Example.COM " and password "correct horse battery"
    Then the response status is 201
    And the response body shows email "ada@example.com"

  # Behaviour: eb-register-taken
  Scenario: Registering a taken email returns 409
    Given an account exists for "ada@example.com" with password "correct horse battery"
    When a caller registers with email "ADA@example.com" and password "another long passphrase"
    Then the response status is 409
    And the response body shows detail "Email is already registered"
    And logging in as "ada@example.com" with password "correct horse battery" still returns 200

  # Behaviour: eb-register-weak
  Scenario Outline: Registering with a weak password returns 422
    Given no account exists for "ada@example.com"
    When a caller registers with email "ada@example.com" and password <password>
    Then the response status is 422
    And the response body shows detail "Password must be 8 to 64 characters and not a common password"

    Examples:
      | password                                                            |
      | "abcdefg"                                                           |
      | "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" |
      | "PASSWORD"                                                          |

  # Behaviour: eb-register-bounds
  Scenario Outline: A password of exactly 8 or 64 characters is accepted
    Given no account exists for "ada@example.com"
    When a caller registers with email "ada@example.com" and password <password>
    Then the response status is 201
    And the response body shows email "ada@example.com"

    Examples:
      | password                                                           |
      | "abcdefgh"                                                         |
      | "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" |

# Behaviour: eb-register-email
  Scenario: Registering with a malformed email returns 422
    When a caller registers with email "not-an-email" and password "correct horse battery"
    Then the response status is 422
    And the response body shows detail "Invalid email"
