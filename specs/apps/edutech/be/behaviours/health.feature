Feature: Health check
  Callers check that the edutech API is running before they use it.

  # Behaviour: eb-health
  Scenario: Health check answers ok
    Given the edutech API is running
    When a caller sends GET /health
    Then the response status is 200
    And the response body shows status "ok"
