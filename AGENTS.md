# Repository Guidelines

Personal learning workspace. Write clear, simple English that non-native speakers can follow, including replies to the
user. Keep changes small.

## Layout

- `apps/` runnable applications: the `edutech-*` and `knowledge-base-*` apps, see Projects and targets.
- `compose.edutech.yaml` and `compose.knowledge-base.yaml` run the local Postgres for each backend. Each file is its own
  Compose project, so resetting one database never touches the other.
- Each app keeps its manual HTTP requests in `api.http`, next to its code, so the requests can be updated with the
  routes they call.
- `libs/` reusable packages. None yet.
- `drill/` hands-on practice code. It is standalone, not an Nx project, and has its own `pyproject.toml`.
- `docs/` human-facing documentation. Only the index READMEs are kept.
- `specs/` Gherkin scenarios and C4 architecture for applications that carry specifications: `edutech` and
  `knowledge-base` so far.
- `scripts/` repository-local automation for the hooks and gates. See [scripts/README.md](scripts/README.md).
- `.husky/` git hooks. Each one runs `./rhino gate run` for its own surface; see
  [Git hooks](#git-hooks-and-the-gate-registry).
- `repo-config.yml` holds the RHINO policy: the Markdown link and Mermaid rules, the behaviour corpus, and the gate
  registry.
- `exercises/` and `local-tmp/` are personal, untracked work areas. Do not edit or commit them.

## Commands

Run from the repository root with `npm run <script>`:

- `npm run test:quick`: quick tests for every project. It does not select only affected projects.
- `npm run test:integration` and `npm run test:e2e`: integration and end-to-end tests, for the projects that declare
  them.
- `npm run test:behaviour:coverage`: checks the Gherkin bindings. See [Behaviour specs](#behaviour-specs).
- `npm run check:markdown-links`, `npm run check:markdown-line-length`: Markdown checks.
- `npm run check:spelling`, `npm run check:hooks`: British spelling and Git hook health.
- `npm run validate:config`: validates `repo-config.yml`.
- `npm run format` and `npm run format:check`: Prettier.
- `npm run lint`, `npm run typecheck`, `npm run build`: Nx tasks for each project.

Nx is used only as a raw task runner. Do not add Nx plugins.

## Git hooks and the gate registry

- `pre-commit` runs `./rhino gate run --surface pre-commit`, which formats only the staged files
  (`scripts/format-staged.sh`).
- `commit-msg` runs `./rhino gate run --surface commit-msg --message-file <file>`, which checks the message as
  Conventional Commits (`scripts/check-commit-message.sh`).
- `pre-push` runs the `public-safety-range` entry only, which scans the pushed range (`scripts/public-safety/check.sh`).

The hooks hold no command list of their own. The one declaration is the gate registry in `repo-config.yml`
(`gates.entries` and `gates.wiring`). Every other check runs on the pull request, through the `quality-gate` job.

A local equivalent of a pull request run is:

```bash
./rhino gate run --surface pull-request --base <sha> --head <sha>
```

## Toolchain and dependencies

- Volta pins Node and npm in the root `package.json` (`volta.node`, `volta.npm`). `engines.node` sets the allowed range.
  There is no `.nvmrc`. CI reads the same pin.
- One root `package-lock.json` serves every app. Run `npm install` from the repository root.
- Use caret ranges (`^`) in `package.json`, as in the `super-*` reference repository. A package used by more than one
  app uses the same range.
- Pick a release that is more than 7 days old, has no known advisory, and is the latest LTS when an LTS exists. Check
  with `npm view <package> time` and `npm audit`. Never run `npm audit fix --force`.
- Keep one copy of each shared package at the root. After a change, run `npm ls <package>` and look for stale copies
  under `apps/*/node_modules`. A second React copy causes "Invalid hook call".
- Biome is the only linter. The root `biome.json` is shared, and each app has a nested `biome.json` with `"root": false`
  and `"extends": "//"`. There is no ESLint, so no tool checks JSDoc comments.
- Each JS app has its own self-contained `tsconfig.json`. No app extends the root `tsconfig.base.json`.

Versions held back on purpose. Check the reason before you bump them:

- `@types/node` stays on 24 to match the Node 24 LTS runtime.
- `npm audit` reports findings in root tooling: `markdownlint-cli2` and its chain, `nx`, and `undici`. The offered fixes
  are downgrades or major upgrades, so they are not applied without a separate review.
- `node-pg-migrate` is not used. Its `glob` dependency has an open advisory, so `knowledge-base-be` runs its own small
  migration runner (`src/migrate.ts`).

## Projects and targets

Run one target with `npx nx <target> <project>`. Every app is an Nx project with its own `project.json`.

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
  - `typecheck`, `lint` (Biome, which skips `public/`), and `test:unit` (Vitest).
  - `test:quick`: typecheck, lint, unit tests (99% coverage floor), then the behaviour coverage check.
- `edutech-web-e2e` (`apps/edutech-web-e2e`, Playwright):
  - `test:e2e`: run the browser tests. Its Playwright config builds and starts `edutech-web` on port 3000, then waits
    for `/api/health`.
  - `lint`, `typecheck`, and `test:quick`.
- `knowledge-base-be` (`apps/knowledge-base-be`, Fastify on Node 24, TypeScript). Its REST API lives under `/api`.
  - `dev` runs `tsx watch` on port 8200. `build` compiles to `dist/`, and `start` runs `dist/main.js` after `build`.
  - `lint` (Biome), `format` (Prettier), `typecheck` (`tsc`), and `test:unit` (Vitest, with the in-memory store).
  - `test:integration`: Vitest against Postgres. Run `db:up` and `db:migrate` first.
  - `db:up` and `db:down`: start and stop Postgres on port 5232, from `compose.knowledge-base.yaml`. `db:migrate`
    applies `migrations/*.sql` once each, in order. `db:reset` deletes all data, then starts and migrates again.
  - `test:quick`: typecheck, lint, unit tests (99% coverage floor), then the behaviour coverage check. It does not need
    Postgres.
- `knowledge-base-web` (`apps/knowledge-base-web`, TanStack Start in SPA mode, so pages render in the browser only, with
  TanStack Router and TanStack Query):
  - `dev` and `start` (Vite preview) run the site on port 3200. Both forward `/api` to the backend on port 8200.
  - `build`, `typecheck`, `lint` (Biome), `test:unit` (Vitest with jsdom), and `test:quick`.
- `knowledge-base-web-e2e` (`apps/knowledge-base-web-e2e`, Playwright):
  - `test:e2e`: run the browser tests. It depends on `knowledge-base-be:db:migrate`. Its Playwright config builds and
    starts the backend and the web app, then waits for `/api/health` on each.
  - `lint`, `typecheck`, and `test:quick`.
- The `edutech-*` and `knowledge-base-*` apps are standalone. Their behaviour is specified in Gherkin under `specs/`.
  The gate registry runs their `test:quick`, `test:integration`, and `test:e2e` targets. Other targets are not checked
  by any gate, so review each `project.json` by hand when they change.

## Practice code

`drill/system-design-algos/in-python` is practice code. It is out of scope of this contract: it has no gate, no coverage
floor, and no behaviour binding. Evidence: `rg -n drill apps .github package.json` prints no lines (no match, exit code
1).

## Conventions

- Prettier is the formatter. Markdown lines stay within 120 columns.
- Commit messages follow Conventional Commits. The `commit-message` gate checks them with commitlint, at commit time and
  on the pull request.
- Third-party actions are pinned to a full commit SHA, with the release tag in a trailing comment. The versions are held
  in the workflow files under `.github/workflows`.
- Commit and push only when the owner asks. Landing on `main` is not deploying.
- Keep test data synthetic and isolated.
- Production data access: an agent never connects to, queries, inspects, or changes a production database or other
  production data store directly. This covers a direct connection, client CLI, ORM, script, or MCP or database tool, and
  also a read-only query. For production, give the human only the query or command text, one line on what it does, and
  what result to paste back. The human reviews and runs it. This rule limits only an agent's direct access to a
  production database or data store. It does not cover release or deploy tooling the user has authorized (including its
  migration and convergence steps), health, readiness, and revision probes, or local data such as a vault, local files,
  and local, test, and agent-created ephemeral databases.
- Remove the test containers, volumes, and networks this work leaked only by exact name, found through their compose
  label `com.docker.compose.project.working_dir` under this checkout, and never with a blanket prune.
- Diagrams are Mermaid with `accTitle` and `accDescr`. Keep labels short and plain. Colours come only from the
  accessible palette in `repo-config.yml`, and each flowchart declares `classDef default`. Decisions are orange, start
  nodes blue, and end nodes teal. ASCII is kept only for file trees.
- Behaviour work starts from a Gherkin scenario in `specs/`, written test-first.
- Keep comments, commit messages, and notes brief. Explain why the code is needed, not what it does.

## Architecture

### Config and secrets

- Build config once from `process.env` at import time. Export the build function too, so tests can call it.
- In production, a missing or invalid required security variable makes the app fail at startup.
- Do not add `.env.example` or `.env.template` files.

### Tests

- The `edutech-*` apps put unit tests next to the source as `*_tests.py` (pytest) and `*_tests.ts` or `*_tests.tsx`
  (Vitest). Their production-only checks use `*_production_tests.*`, which the `test:unit` targets skip.
- The `knowledge-base-*` apps follow the same rule. Their Postgres tests live in `tests/integration`, and only the
  `test:integration` target runs them.

## Behaviour specs

Gherkin feature files live under `specs/apps/<product>/<app>/behaviours/`. Four corpora exist so far: `edutech/be`,
`edutech/web`, `knowledge-base/be`, and `knowledge-base/web`. See [specs/apps/README.md](specs/apps/README.md).

A test binds to a scenario with one comment line in the test file:

```text
@scenario <feature-path>: <scenario name>
```

`<feature-path>` is relative to the repository root. The comment uses the language's marker (`#` in Python, `//` in
TypeScript). The level comes from the folder: unit tests sit next to the source, integration tests sit in
`tests/integration`, and end-to-end tests sit in `tests/e2e` or in the `<app>-e2e` project.
`./rhino behaviour coverage validate` checks the bindings, and the `behaviour-coverage` gate runs it on the pull
request.

## Delivery

All changes land through a pull request from a worktree branch named for the task, checked out under `worktrees/<task>`.
The `quality-gate` job in `.github/workflows/pr-quality-gate.yml` is the one required check. It fails unless every job
before it succeeds. The pull-request entries run in these jobs:

- `checks`: public-safety-tree, public-safety-tests, repo-config, internal-link, mermaid, markdownlint, format-check,
  python-format, british-spelling, hooks-health, behaviour-coverage.
- `commit-messages`: commit-message, commit-history, public-safety-range, public-safety-message.
- `verify-clean`: format-staged, then a failure if the replay changed any file.
- `quick-<project>` and `integration-<project>`: one job for each quick and integration entry.

Each integration job runs its suite through `scripts/tee-output.sh`, which keeps the full output in
`local-tmp/gate-logs/`, and a failing job prints the end of that log and uploads it.

The scheduled surface runs the three end-to-end entries in `.github/workflows/main-test.yml`: on each push to `main`,
once a day, and on manual dispatch.

## Gate inventory

Each row is one gate: a registry entry from `repo-config.yml`, with the surface where it runs.

| Surface      | Entry id                       | What it checks                                                     |
| ------------ | ------------------------------ | ------------------------------------------------------------------ |
| pre-commit   | format-staged                  | Prettier on the staged files only                                  |
| commit-msg   | commit-message                 | Conventional Commits for the message                               |
| pre-push     | public-safety-range            | Public-safety scan of the pushed range                             |
| pull-request | format-staged                  | Replays formatting; fails if any file changes                      |
| pull-request | commit-message                 | Conventional Commits for the message                               |
| pull-request | commit-history                 | Conventional Commits for each commit in the range                  |
| pull-request | public-safety-range            | Public-safety scan of the range                                    |
| pull-request | public-safety-message          | Public-safety scan of the message text                             |
| pull-request | public-safety-tree             | Public-safety scan of the tracked tree                             |
| pull-request | public-safety-tests            | Regression tests of the public-safety scanner                      |
| pull-request | repo-config                    | `./rhino repo-config validate`                                     |
| pull-request | internal-link                  | `./rhino md internal-link validate`                                |
| pull-request | mermaid                        | `./rhino md mermaid validate`                                      |
| pull-request | markdownlint                   | Markdown line length (markdownlint-cli2)                           |
| pull-request | format-check                   | `prettier --check .`                                               |
| pull-request | python-format                  | `ruff format --check .` in edutech-be                              |
| pull-request | british-spelling               | Forbidden non-British spellings                                    |
| pull-request | hooks-health                   | Husky hooks are installed and executable                           |
| pull-request | behaviour-coverage             | Corpus scenarios bound to unit tests; other levels bound or exempt |
| pull-request | quick-edutech-be               | Typecheck, lint, unit tests, behaviour coverage                    |
| pull-request | quick-edutech-web              | Typecheck, lint, unit tests, behaviour coverage                    |
| pull-request | quick-edutech-web-e2e          | Typecheck and lint                                                 |
| pull-request | quick-knowledge-base-be        | Typecheck, lint, unit tests, behaviour coverage                    |
| pull-request | quick-knowledge-base-web       | Typecheck, lint, unit tests                                        |
| pull-request | quick-knowledge-base-web-e2e   | Typecheck and lint                                                 |
| pull-request | integration-edutech-be         | Pytest integration tests against Postgres                          |
| pull-request | integration-edutech-web        | Vitest integration config, after the build                         |
| pull-request | integration-knowledge-base-be  | Vitest integration tests against Postgres                          |
| pull-request | integration-knowledge-base-web | The web app's test:integration target                              |
| scheduled    | e2e-edutech-be                 | Pytest end-to-end tests, after Postgres starts                     |
| scheduled    | e2e-edutech-web                | Playwright end-to-end suite                                        |
| scheduled    | e2e-knowledge-base             | Playwright suite, after the backend migrates                       |

## Standards

This repository adopts the ose-rules standard at commit `a689f46`, which conforms the catalog to the test and gate
contract. It follows these modules:

- Test-and-gate contract: the gate registry in `repo-config.yml`, and the `quality-gate` job that requires every
  pull-request entry.
- Hermetic unit tests: the lint configuration of `edutech-be`, `edutech-web`, and `knowledge-base-be` rejects access to
  the host, such as the network and processes, from unit tests.
- Behaviour binding: Gherkin corpora under `specs/`, bound to tests by `@scenario` lines and checked by
  `behaviour-coverage`.
- Public-safety scanner: the copy under `scripts/public-safety/`. Its README is excluded from the Markdown link check,
  because its links point at ose-rules files that this repository does not hold.
