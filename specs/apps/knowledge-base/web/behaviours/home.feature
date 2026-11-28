Feature: Home page and navigation
  Visitors see whether they are signed in, and the navigation reaches each page.

  # Behaviour: kb-web-home
  Scenario: The home page tells a visitor they are not signed in
    Given a visitor is not signed in
    When the visitor opens the home page
    Then the page shows "You are not signed in."

  # Behaviour: kb-web-nav
  Scenario Outline: The navigation links reach the home, register and log in pages
    Given a visitor who is not signed in opens any page
    When the visitor selects the navigation link "<link>"
    Then the page shows "<expected>"

    Examples:
      | link     | expected               |
      | Home     | You are not signed in. |
      | Register | Email                  |
      | Log in   | Email                  |

  # Behaviour: kb-web-session
  Scenario: A page reload signs the user out
    Given a visitor has signed in as "ada@example.com"
    And the home page shows "Signed in as ada@example.com"
    When the visitor reloads the page
    Then the home page shows "You are not signed in."
