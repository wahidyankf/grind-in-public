---
description: >-
  Lists every project in this repository, its targets, and the standing of practice code.
when_to_use: >-
  Use when running or changing a project, a target, or code under drill/.
---

# Projects and Targets

Run one target with `pnpm exec nx <target> <project>`. Every app is an Nx project with its own `project.json`.

- `edutech-be` (`apps/edutech-be`, FastAPI on Python 3.13). Run `uv sync` in `apps/edutech-be` before its targets.
  - `dev` and `start`: run uvicorn on port 8000. `dev` reloads on change.
  - `lint`: ruff. `typecheck`: pyright. `test:unit`: pytest, without the `integration` tests.
  - `test:integration`: pytest for the Postgres tests. Run `db:up` first.
  - `db:up` and `db:down`: start and stop Postgres on port 5432, from `compose.edutech.yaml`. `db:migrate` applies
    Alembic migrations. `db:reset` deletes all data, then starts and migrates again.
  - `test:quick`: typecheck, lint, unit tests (99% coverage floor), then the behaviour coverage check. It does not need
    Postgres.
- `edutech-web` (`apps/edutech-web`, Next.js):
  - `dev` and `start`: run the site on port 3000. `start` runs after `build`.
  - `build`: make a production build.
  - `typecheck`, `lint` (oxlint, which skips `public/`), and `test:unit` (Vitest).
  - `test:quick`: typecheck, lint, unit tests (99% coverage floor), then the behaviour coverage check.
- `edutech-web-e2e` (`apps/edutech-web-e2e`, Playwright):
  - `test:e2e`: run the browser tests. Its Playwright config builds and starts `edutech-web` on port 3000, then waits
    for `/api/health`.
  - `lint`, `typecheck`, and `test:quick`.
- `knowledge-base-be` (`apps/knowledge-base-be`, Fastify on Node 24, TypeScript). Its REST API lives under `/api`.
  - `dev` runs `tsx watch` on port 8200. `build` compiles to `dist/`, and `start` runs `dist/main.js` after `build`.
  - `lint` (oxlint), `format` (oxfmt), `typecheck` (`tsc`), and `test:unit` (Vitest, with the in-memory store).
  - `test:integration`: Vitest against Postgres. Run `db:up` and `db:migrate` first.
  - `db:up` and `db:down`: start and stop Postgres on port 5232, from `compose.knowledge-base.yaml`. `db:migrate`
    applies `migrations/*.sql` once each, in order. `db:reset` deletes all data, then starts and migrates again.
  - `test:quick`: typecheck, lint, unit tests (99% coverage floor), then the behaviour coverage check. It does not need
    Postgres.
- `knowledge-base-web` (`apps/knowledge-base-web`, TanStack Start in SPA mode, so pages render in the browser only, with
  TanStack Router and TanStack Query):
  - `dev` and `start` (Vite preview) run the site on port 3200. Both forward `/api` to the backend on port 8200.
  - `build`, `typecheck`, `lint` (oxlint), `test:unit` (Vitest with jsdom), and `test:quick`.
- `knowledge-base-web-e2e` (`apps/knowledge-base-web-e2e`, Playwright):
  - `test:e2e`: run the browser tests. It depends on `knowledge-base-be:db:migrate`. Its Playwright config builds and
    starts the backend and the web app, then waits for `/api/health` on each.
  - `lint`, `typecheck`, and `test:quick`.
- The `edutech-*` and `knowledge-base-*` apps are standalone. Their behaviour is specified in Gherkin under `specs/`.
  The gate registry runs their `test:quick`, `test:integration`, and `test:e2e` targets. Other targets are not checked
  by any gate, so review each `project.json` by hand when they change.

## Practice Code

`drill/system-design-algos/in-python` is practice code. It is out of scope of this contract: it has no gate, no coverage
floor, and no behaviour binding. Evidence: `rg -n drill apps .github package.json` prints no lines (no match, exit code
1).
