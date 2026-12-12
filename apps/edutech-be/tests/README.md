# Tests

The edutech-be test suite has three levels. Each level runs on its own, and each scenario in
`specs/apps/edutech/be/behaviours` is bound at all three.

- `../edutech_be/**/*_tests.py`: unit tests, next to the code they test, in each layer package. The package root holds
  `main_tests.py`, `config_tests.py`, `architecture_tests.py`, and `size_limits_tests.py`, which cover the composition
  root, the settings, the layer rules, and the size limits: 300 lines per file and 50 per function, across `edutech_be`,
  `tests`, and `migrations`. They are hermetic. They read no clock, environment, network, process, or randomness, and
  take doubles instead. `uv run pytest` runs them and measures branch coverage, which must reach 99 percent. Pyright
  runs in strict mode over `edutech_be`, `tests`, and `migrations`, and ruff's D1 rules require a docstring on every
  public module, class, and function. Magic methods are exempt (D105). `httpx2` is a dev dependency because Starlette's
  `TestClient` imports it first; without it, pyright cannot type the client.
- `contracts/`: `openapi.json`, the document that `GET /openapi.json` publishes. `main_tests.py` compares the served
  bytes with it.
- `integration/`: real Postgres through `DATABASE_URL`, with each test in a transaction that is rolled back. Run with
  `uv run pytest tests/integration --no-cov`.
- `e2e/`: the app served by uvicorn on a free loopback port, called over HTTP against the real Postgres. Run with
  `uv run pytest tests/e2e --no-cov`.

`doubles/` holds the fakes the unit tests use. Coverage does not count them. `route_support.py` and
`integration/support.py` hold shared helpers for the route and integration tests; each folder's `conftest.py` holds its
fixtures.
