# Tests

The edutech-web suite has three levels. Each scenario in `specs/apps/edutech/web/behaviours` is bound at all three.

- `../app/**/*_tests.ts(x)` and `../domain/**/*_tests.ts`: unit tests, next to the code they test. They are hermetic:
  `.oxlintrc.json` bans the file system, process, network, and timer APIs in them, and the `hermetic-clock` gate
  (`scripts/check-hermetic-clock.mjs`) bans `new Date()` with no argument, which lint does not catch.
  `pnpm exec nx run edutech-web:test:unit` runs them with V8 coverage, which must reach 99 percent.
- `integration/`: the production build served by `next start` on a free loopback port, called over HTTP.
  `pnpm exec nx run edutech-web:test:integration` builds first, then runs `vitest.integration.config.mts`.
- `../../edutech-web-e2e/tests/`: the browser journeys, run by Playwright against the same production build.

`doubles/` holds the test doubles, and `support/` holds the integration global setup. Coverage counts neither.
