# Domain

The domain holds the service's values and rules as plain TypeScript.

## What the checks reject

- Any import that is not relative, such as a package or a framework: `domain/architecture_tests.ts`. oxlint also names
  next, react, and react-dom, with their subpaths.
- Any relative import that leaves this folder, so no `app/` or `tests/` import: `domain/architecture_tests.ts`, and
  oxlint in `.oxlintrc.json`.
- Reads of `process` and calls of `require`: `domain/architecture_tests.ts`. oxlint also rejects the globals `process`,
  `fetch`, timers, `XMLHttpRequest`, `WebSocket`, `require`, and `Buffer`.

## Files

- `health.ts`: the health answer, `{ status: "ok" }`. The route in `app/api/health/route.ts` renders it.
- `*_tests.ts`: unit tests for the domain. They are hermetic, like the app's unit tests.

The app is the only adapter layer. This app has one route and one page, so there is no separate application layer: a use
case would only pass the value through. Add one when a second caller needs the same rule.
