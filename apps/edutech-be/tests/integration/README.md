# Integration Tests

These tests need the Postgres database named by `DATABASE_URL`. The default is the compose database in
`compose.edutech.yaml`. Each test runs inside one transaction that is rolled back, so the suite leaves no rows behind.

Run them with `uv run pytest tests/integration --no-cov` after `db:up` and `db:migrate`. The Nx target
`test:integration` declares both as dependencies.
