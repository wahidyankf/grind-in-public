Feature: Home page
  Visitors see the starter home page and can open its outside links.

  # Behaviour: ew-home
  Scenario: The home page shows the logo and the main heading
    Given a visitor opens the home page
    Then the page shows an image with the alt text "Next.js logo"
    And the main heading starts with "To get started"

  # Behaviour: ew-links
  Scenario: The home page links open in a new tab without access to the opener
    Given a visitor opens the home page
    Then the links "Templates", "Learning", "Deploy Now" and "Documentation" each open in a new tab
    And none of those links gives the new page access to the page that opened it

  # Behaviour: ew-health
  Scenario: The health route answers ok
    Given the edutech web app is running
    When a caller sends GET /api/health
    Then the response status is 200
    And the response body shows status "ok"
