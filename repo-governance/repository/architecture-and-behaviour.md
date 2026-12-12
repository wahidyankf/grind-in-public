---
description: >-
  States the configuration, test placement, and behaviour-binding rules that application code follows.
when_to_use: >-
  Use when changing application configuration, adding a test, or binding a Gherkin scenario.
---

# Architecture and Behaviour Specs

## Config and Secrets

- Build config once from `process.env` at import time. Export the build function too, so tests can call it.
- In production, a missing or invalid required security variable makes the app fail at startup.
- Do not add `.env.example` or `.env.template` files.

## Tests

- The `edutech-*` apps put unit tests next to the source as `*_tests.py` (pytest) and `*_tests.ts` or `*_tests.tsx`
  (Vitest). Their production-only checks use `*_production_tests.*`, which the `test:unit` targets skip. `edutech-be` is
  layered as `domain`, `application`, and `adapters`; its `architecture_tests.py` fails the build when an import crosses
  a layer the wrong way, when the domain or application imports a standard-library module that does I/O, or when either
  reads the clock. `knowledge-base-be` enforces its boundaries in `biome.json` and `src/architecture_tests.ts`: Biome
  names the packages and cross-layer imports, and the architecture test allow-lists every import of the domain and
  application layers. `edutech-web` keeps its values and rules in `domain/`. `domain/architecture_tests.ts` and
  `biome.json` keep it free of framework, app, and test imports.
- The `knowledge-base-*` apps follow the same rule. Their Postgres tests live in `tests/integration`, and only the
  `test:integration` target runs them.

## Behaviour Specs

Gherkin feature files live under `specs/apps/<product>/<app>/behaviours/`. Four corpora exist so far: `edutech/be`,
`edutech/web`, `knowledge-base/be`, and `knowledge-base/web`. See [specs/apps/README.md](../../specs/apps/README.md).

A test binds to a scenario with one comment line in the test file:

```text
@scenario <feature-path>: <scenario name>
```

`<feature-path>` is relative to the repository root. The comment uses the language's marker (`#` in Python, `//` in
TypeScript). The level comes from the folder: unit tests sit next to the source, integration tests sit in
`tests/integration`, and end-to-end tests sit in `tests/e2e` or in the `<app>-e2e` project.
`./rhino behaviour coverage validate` checks the bindings, and the `behaviour-coverage` gate runs it on the pull
request.
