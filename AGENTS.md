# grind-in-public: agent instructions

This is a personal learning workspace. Write clear, simple English that non-native speakers can follow, including
replies to the user. Keep changes small. The README and `docs/` are for people; this file is for coding agents.

## Layout

- `apps/`: runnable applications, the `edutech-*` and `knowledge-base-*` apps. See
  [Projects and Targets](docs/reference/projects-and-targets.md).
- `compose.edutech.yaml` and `compose.knowledge-base.yaml` run the local Postgres for each backend. Each file is its own
  Compose project, so resetting one database never touches the other.
- Each app keeps its manual HTTP requests in `api.http`, next to its code.
- `libs/`: reusable packages. None yet.
- `drill/`: hands-on practice code. It is standalone, not an Nx project, and has its own `pyproject.toml`.
- `docs/`: human-facing documentation. `docs/reference/` holds the reference facts about this repository.
- `specs/`: Gherkin scenarios and C4 architecture for applications that carry specifications.
- `scripts/`: repository-local automation for the hooks and gates. See [scripts/README.md](scripts/README.md).
- `.husky/`: Git hooks. Each one runs `./rhino gate run` for its own surface.
- `.github/workflows/`: CI. `pr-quality-gate.yml` runs the pull-request gates.
- `repo-config.yml`: the RHINO policy, including the word-budget rules and the gate registry.
- `exercises/` and `local-tmp/`: personal, untracked work areas.

## Commands

Run from the repository root with `pnpm run <script>`:

- `pnpm run test:quick`: quick tests for every project. It does not select only affected projects.
- `pnpm run test:integration` and `pnpm run test:e2e`: integration and end-to-end tests, for the projects that declare
  them.
- `pnpm run test:behaviour:coverage`: checks the Gherkin bindings. See
  [Architecture and Behaviour Specs](docs/reference/architecture-and-behaviour.md#behaviour-specs).
- `pnpm run check:markdown-links` and `pnpm run check:markdown-line-length`: Markdown checks.
- `pnpm run check:spelling` and `pnpm run check:hooks`: British spelling and Git hook health.
- `pnpm run validate:config`: validates `repo-config.yml`.
- `pnpm run format` and `pnpm run format:check`: oxfmt.
- `pnpm run lint`: repository-wide oxlint. Lint `edutech-be` (Python, ruff) with `pnpm exec nx lint edutech-be`.
- `pnpm run typecheck` and `pnpm run build`: Nx tasks for each project.
- `./rhino gate run --surface pull-request --entry <id> --base <sha> --head <sha>`: one pull-request gate locally.
- `bash scripts/protected-paths-ignore.test.sh` needs ripgrep, which `.mise.toml` pins.

Nx is only a raw task runner; do not add Nx plugins.

## Conventions

- oxfmt is the formatter. Markdown lines stay within 120 columns.
- Commit messages follow Conventional Commits. The `commit-message` gate checks them.
- Third-party actions are pinned to a full commit SHA, with the release tag in a trailing comment.
- Landing on `main` is not deploying.
- Behaviour work starts from a Gherkin scenario in `specs/`, written test-first.
- Diagrams are Mermaid, drawn top to bottom (`flowchart TD`), with `accTitle` and `accDescr`. Keep labels short and
  plain. Use only the accessible palette in `repo-config.yml`, and declare `classDef default` in each flowchart. Use
  ASCII only for file trees.
- Keep comments, commit messages, and notes brief. Explain why the code is needed, not what it does.

## Safety

- Never open an `.env*` file, a `secrets/` or `credentials/` folder, a private key, or a `*.local.yml` file. Never print
  environment variables.
- Use synthetic test data, isolated from anything real.
- Production data: an agent never connects to, queries, inspects, or changes a production database or other production
  data store directly. This covers a direct connection, a client CLI, an ORM, a script, an MCP or database tool, and a
  read-only query. For production, give the human only the query or command text, one line on what it does, and what
  result to paste back. This rule does not cover authorized release or deploy tooling, health probes, or local, test, or
  agent-created ephemeral data.
- Remove the test containers, volumes, and networks that this work leaked, only by exact name. Find them through their
  Compose label `com.docker.compose.project.working_dir` under this checkout. Never use a blanket prune.
- `exercises/` and `local-tmp/` stay personal and untracked. Do not edit, commit, or publish them.
- Without the owner's authorization for that one operation, do none of these: skip a hook or a gate; run a force or
  history-rewriting Git operation; delete anything the task did not create; merge; release or deploy; write in another
  repository; or access another machine.
- Send work to another machine only when the owner authorizes it, and only to a machine that `./rhino context list`
  names. When a task needs a project, vault, or machine outside this checkout, run `./rhino context list` first. Never
  commit the `agent-context.local.yml` file that lists them, and never copy a listed value into published text.

## Delivery

- All changes land through a pull request from a task branch, in a worktree at `worktrees/<task>`.
- The `quality-gate` check in `.github/workflows/pr-quality-gate.yml` is the one required check. It must be green.
- A pull request from another account needs code-owner approval.
- Before every push and before every merge, run an independent leak review of the exact head from a maintainer command
  center. Never run it from the checkout under review.
- An agent merges only a pull request that has been ready for review for at least 30 minutes, unless the owner waives
  that wait for that one pull request.
- A pipeline outage is not a pass. Check the service status, record the outage, wait, and rerun. Never bypass a check.
- Squash-merge with `--match-head-commit`, so the merge lands only the reviewed commit.
- Whoever merges immediately removes what the delivery created: its worktree, branch, build output, cache, and
  `local-tmp/` scratch. Do this in the same session, then prove they are gone.
- Commit and push only when the owner asks.

## Repository Reference

Read the covering document before starting; its rules bind like the ones above. Where a reference document disagrees
with this file, this file wins.

- [Reference index](docs/reference/README.md)
- [Git Hooks and the Gate Registry](docs/reference/hooks-and-gates.md), with the
  [Gate Inventory](docs/reference/gate-inventory.md)
- [Toolchain and Dependencies](docs/reference/toolchain-and-dependencies.md), with the
  [JavaScript Toolchain](docs/reference/javascript-toolchain.md) and the
  [Dependency Bump Policy](docs/reference/dependency-bump-policy.md)
- [Projects and Targets](docs/reference/projects-and-targets.md)
- [Architecture and Behaviour Specs](docs/reference/architecture-and-behaviour.md)
- [Standards](docs/reference/standards.md)
