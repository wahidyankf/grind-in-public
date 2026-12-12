"""Integration test for the health route, with real settings."""

import pytest
from fastapi.testclient import TestClient

from edutech_be.application.auth import AuthPorts
from edutech_be.config import build_settings
from edutech_be.main import create_app

pytestmark = pytest.mark.integration


# @scenario specs/apps/edutech/be/behaviours/health.feature: Health check answers ok
def test_health_answers_ok_from_the_app_built_with_real_settings(
    ports: AuthPorts,
) -> None:
    """GET /health answers ok from an app built with the real settings."""
    client = TestClient(create_app(build_settings({}), ports))

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
