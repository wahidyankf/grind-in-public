"""Fixtures that start the app with uvicorn for the e2e tests."""

import os
import socket
import subprocess
import sys
import time
from collections.abc import Iterator, Mapping
from pathlib import Path
from typing import IO

import httpx
import pytest

from tests.e2e.support import LiveServer, StartServer

APP_ROOT = Path(__file__).resolve().parents[2]
STARTUP_SECONDS = 30


def _free_loopback_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.bind(("127.0.0.1", 0))
        return int(probe.getsockname()[1])


def _wait_until_healthy(
    base_url: str, process: subprocess.Popen[bytes], log_path: Path
) -> None:
    deadline = time.monotonic() + STARTUP_SECONDS
    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise RuntimeError(f"the server exited during startup; log: {log_path}")
        try:
            if httpx.get(f"{base_url}/health", timeout=1).status_code == 200:
                return
        except httpx.TransportError:
            pass
        time.sleep(0.2)
    raise RuntimeError(f"the server did not answer /health; log: {log_path}")


@pytest.fixture(scope="session")
def start_server(
    tmp_path_factory: pytest.TempPathFactory,
) -> Iterator[StartServer]:
    """Start a server with the given environment overrides."""
    # A value of None removes that variable from the server's environment.
    log_dir = tmp_path_factory.mktemp("servers")
    processes: list[subprocess.Popen[bytes]] = []
    handles: list[IO[bytes]] = []

    def start(changes: Mapping[str, str | None] | None = None) -> LiveServer:
        environment = dict(os.environ)
        for key, value in (changes or {}).items():
            if value is None:
                environment.pop(key, None)
            else:
                environment[key] = value
        port = _free_loopback_port()
        log_path = log_dir / f"server-{port}.log"
        handle = log_path.open("wb")
        handles.append(handle)
        process = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "uvicorn",
                "edutech_be.main:create_default_app",
                "--factory",
                "--host",
                "127.0.0.1",
                "--port",
                str(port),
            ],
            cwd=APP_ROOT,
            env=environment,
            stdout=handle,
            stderr=subprocess.STDOUT,
        )
        processes.append(process)
        base_url = f"http://127.0.0.1:{port}"
        _wait_until_healthy(base_url, process, log_path)
        return LiveServer(base_url=base_url, log_path=log_path)

    yield start
    for process in processes:
        process.terminate()
    for process in processes:
        process.wait(timeout=10)
    for handle in handles:
        handle.close()


@pytest.fixture(scope="session")
def live_server(
    start_server: StartServer,
) -> LiveServer:
    """Start a server with the default environment."""
    # The shared server reads DATABASE_URL from the environment, as the project does.
    return start_server(None)
