Feature: API address on the web app
  The web app forwards API calls to the backend, so a browser calls one address.

  # Behaviour: kb-web-proxy
  Scenario: Requests to /api on the web origin reach the backend
    Given the knowledge base API and web app are running
    When a caller sends GET /api/health to the web address
    Then the response status is 200
    And the response body shows status "ok"
