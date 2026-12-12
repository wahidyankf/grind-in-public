"""End-to-end check of the health route."""

import pytest

from tests.e2e.support import LiveServer, call

pytestmark = pytest.mark.e2e


# @scenario specs/apps/edutech/be/behaviours/health.feature: Health check answers ok
def test_health_check_answers_ok_over_http(live_server: LiveServer) -> None:
    """GET /health answers 200 with status ok over HTTP."""
    response = call(live_server, "GET", "/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
