# End-to-End Tests

These tests start the real app with uvicorn on a free loopback port, wait for `GET /health`, and call it over HTTP. The
app uses the real Postgres named by `DATABASE_URL`. The fixtures in `conftest.py` set the environment per server, for
the configuration scenarios.

Users cannot be deleted, because the database rejects deletes. So each test builds its own email address from the
scenario's address.

Run them with `uv run pytest tests/e2e --no-cov` after `db:up` and `db:migrate`. The Nx target `test:e2e` declares both
as dependencies.
