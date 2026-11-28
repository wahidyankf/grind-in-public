# Tests

- `integration/` holds the integration tests, run by `vitest.integration.config.mts`.
- `support/` holds the doubles and helpers that the unit and integration tests share. It sits outside `src/`, so
  coverage never measures it.
