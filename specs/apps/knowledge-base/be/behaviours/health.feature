Feature: Health check
  Callers check that the knowledge base API is running before they use it.

  # Behaviour: kb-be-health
  Scenario: Health check answers ok
    Given the knowledge base API is running
    When a caller sends GET /api/health
    Then the response status is 200
    And the response body shows status "ok"
