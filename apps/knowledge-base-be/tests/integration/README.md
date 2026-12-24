# Integration Tests

Tests named `*_tests.ts` that run against Postgres with migrations applied, and against the real server started in a
child process. Run them with `pnpm exec nx run knowledge-base-be:test:integration`, which applies migrations first.
