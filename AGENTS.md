# Repository Guidelines

Personal learning workspace. Write clear, simple English non-native speakers can follow, including replies to the user.
Keep changes small.

## Layout

- `apps/` runnable applications: the `edutech-*` and `knowledge-base-*` apps, see
  [Projects and Targets](repo-governance/repository/projects-and-targets.md).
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
  [Git hooks](repo-governance/repository/hooks-and-gates.md).
- `repo-config.yml` holds the RHINO policy: the harness profiles, the staged-path and word-budget rules, the Markdown
  link and Mermaid rules, the behaviour corpus, and the gate registry.
- `agents/`, `.agents/`, and `repo-governance/` hold the coding agents, their skills, and the rules they follow.
- `exercises/` and `local-tmp/` are personal, untracked work areas. Do not edit or commit them.

## Commands

Run from the repository root with `pnpm run <script>`:

- `pnpm run test:quick`: quick tests for every project. It does not select only affected projects.
- `pnpm run test:integration` and `pnpm run test:e2e`: integration and end-to-end tests, for the projects that declare
  them.
- `pnpm run test:behaviour:coverage`: checks the Gherkin bindings. See
  [Behaviour specs](repo-governance/repository/architecture-and-behaviour.md#behaviour-specs).
- `pnpm run check:markdown-links`, `pnpm run check:markdown-line-length`: Markdown checks.
- `pnpm run check:spelling`, `pnpm run check:hooks`: British spelling and Git hook health.
- `pnpm run validate:config`: validates `repo-config.yml`.
- `pnpm run format` and `pnpm run format:check`: oxfmt.
- `pnpm run lint`: the repository-wide oxlint run over the JavaScript and TypeScript apps. `edutech-be` is Python and
  lints with ruff: `pnpm exec nx lint edutech-be`.
- `pnpm run typecheck`, `pnpm run build`: Nx tasks for each project.

Nx is only a raw task runner; do not add Nx plugins.

## Conventions

- oxfmt is the formatter. Markdown lines stay within 120 columns.
- Commit messages follow Conventional Commits. The `commit-message` gate checks them with commitlint, at commit time and
  on the pull request.
- Third-party actions are pinned to a full commit SHA, with the release tag in a trailing comment. The versions are held
  in the workflow files under `.github/workflows`.
- Commit and push only when the owner asks. Landing on `main` is not deploying.
- Skip a hook or force a Git operation only with the owner's authorization for that one operation.
- Keep test data synthetic and isolated.
- Production data access: an agent never connects to, queries, inspects, or changes a production database or other
  production data store directly. This covers a direct connection, client CLI, ORM, script, or MCP or database tool, and
  also a read-only query. For production, give the human only the query or command text, one line on what it does, and
  what result to paste back. The human reviews and runs it. It covers only direct access, not authorized release or
  deploy tooling, health probes, or local, test, or agent-created ephemeral data.
- Remove the test containers, volumes, and networks this work leaked only by exact name, found through their compose
  label `com.docker.compose.project.working_dir` under this checkout, and never with a blanket prune.
- Diagrams are Mermaid with `accTitle` and `accDescr`. Keep labels short and plain. Use only the accessible palette in
  `repo-config.yml`; each flowchart declares `classDef default` (decisions orange, starts blue, ends teal). ASCII only
  for file trees.
- Behaviour work starts from a Gherkin scenario in `specs/`, written test-first.
- Keep comments, commit messages, and notes brief. Explain why the code is needed, not what it does.
- Never open a `*.local.yml` file, an environment file, or a `secrets` or `credentials` folder, and never print
  environment variables.

## Delivery

All changes land through a pull request from a task branch in a worktree at `worktrees/<task>`. The `quality-gate` job
(`.github/workflows/pr-quality-gate.yml`) is the one required check; it fails unless every prior job succeeds.

Whoever merges the pull request immediately removes what that delivery created: its worktree, branch, build output and
cache, and `local-tmp/` scratch, in the same session, then proves they are gone. Waiting violates this rule; no check
gates it, because only the delivering actor can prove authorship. When the owner says propagate, propagasi, adopt, or
adopsi to {{some projects}}, land it on `origin/main` where one exists, else local `main` (uncommitted is fine), and
clean up the delivery's artifacts, build cache, and worktrees.

## Repository Reference

Read the covering document before starting; its rules bind like the ones above.

- [Git hooks and the gate registry](repo-governance/repository/hooks-and-gates.md), with the
  [gate inventory](repo-governance/repository/gate-inventory.md)
- [Toolchain and dependencies](repo-governance/repository/toolchain-and-dependencies.md)
- [Projects, targets, and practice code](repo-governance/repository/projects-and-targets.md)
- [Config, secrets, tests, and behaviour specs](repo-governance/repository/architecture-and-behaviour.md)
- [Standards and precedence](repo-governance/repository/standards.md): where an adopted document disagrees with this
  file or those above, this repository's rule wins.

## Coding Agents

- Canonical agents live in [agents/](agents/README.md), and skills in [.agents/skills/](.agents/skills/README.md). Rules
  they cite live under [repo-governance/](repo-governance/README.md). Edit those sources, then run
  `./rhino harness adapters generate`. Never edit a generated route.
- Skill routes and `CLAUDE.md` are committed. Agent adapters are generated on each machine and ignored: see
  [Harness Adapters](repo-governance/development/agents/harness-adapters.md).
- One person's models go in the ignored `repo-config.local.yml`, shaped like
  [repo-config.local.example.yml](repo-config.local.example.yml): see
  [Local Configuration](repo-governance/conventions/structure/local-configuration.md).
- Git hooks, `pnpm install`, and harness session starts regenerate adapters. A `git pull --rebase` that replays local
  commits skips `post-merge`: see
  [Adapter Generation Hooks](repo-governance/development/agents/harness-adapters/004-adapter-generation-hooks.md).

## Local Context

When a task needs a project, vault, or machine outside this checkout, run `./rhino context list` first and follow
[Local Agent Context](repo-governance/conventions/structure/local-agent-context.md). Its values come from the ignored
`agent-context.local.yml`, shaped like [agent-context.local.example.yml](agent-context.local.example.yml). Never commit
that file or copy a listed value into published text.

## Remote Dispatch

Send compute to another machine only as [Remote Dispatch](repo-governance/development/workflow/remote-dispatch.md)
allows: targets come from the context listing, and none listed means no dispatch.
