# Domain

The domain holds the service's values and rules as plain TypeScript. It imports nothing from the framework or from the
rest of the app: no `next`, `react`, `app/`, or test helpers. `biome.json` enforces this.

- `health.ts`: the health answer, `{ status: "ok" }`. The route in `app/api/health/route.ts` renders it.
- `*_tests.ts`: unit tests for the domain. They are hermetic, like the app's unit tests.

The app is the only adapter layer. This app has one route and one page, so there is no separate application layer: a use
case would only pass the value through. Add one when a second caller needs the same rule.
