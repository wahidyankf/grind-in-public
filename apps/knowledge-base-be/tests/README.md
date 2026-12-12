# Tests

Tests that are not colocated with their source. `doubles/` holds the in-memory stand-ins for the store, the pool, and
the file system, and `ports.ts`, which wires the real adapters for unit tests (see `doubles/README.md`). `integration/`
holds tests that run against a real local Postgres and the real server entry.
