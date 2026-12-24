# Grind in Public

Personal lifelong-learning workspace maintained by **Wahidyan Kresna Fridayoka**.

[LinkedIn](https://www.linkedin.com/in/wahidyan-kresna-fridayoka/)

This repository is where I practice, review, and document the craft of software engineering, in the open, for as long as
I keep building.

This README and [`docs/`](docs/README.md) are for people. Coding agents start at [`AGENTS.md`](AGENTS.md).

## Hands-On by Design

Unlike my `ose-*` repositories, this repository is intentionally not fully automation-first. I will complete parts of
the work by hand—especially coding exercises and drills—to build muscle memory, reinforce the fundamentals, and practice
recalling and explaining solutions without help.

Tools can support review and feedback, but they should not replace the hands-on practice at the heart of this
repository.

## Focus Areas

- Data structures and algorithms
- Coding exercises and problem-solving patterns
- System design
- Computer science and software engineering fundamentals
- Languages, tools, and engineering craft
- Retrospective notes on what stuck and what did not

## Practice Workflow

1. Choose a topic or problem worth understanding.
2. Work through it by hand under deliberate constraints, without shortcuts.
3. Record the solution and reasoning.
4. Review trade-offs, mistakes, and possible improvements.
5. Revisit the exercise until the approach is clear and repeatable.

## Goal

Build strong fundamentals, explain solutions clearly, and keep compounding skill as a software engineer over years
rather than cramming for a deadline.

## Nx Workspace

The repository uses Nx as a raw task runner for its pnpm workspaces:

- `apps/` holds runnable applications.
- `libs/` holds reusable packages consumed by applications.

Build all projects with `pnpm run build` and run quick checks with `pnpm test`. This workspace deliberately avoids
technology-specific Nx plugins and uses Nx only as a raw task runner.

Markdown links and diagrams are checked by [RHINO](https://github.com/wahidyankf/rhino), a Rust CLI consumed through a
checksum-pinned wrapper. Its policy lives in `repo-config.yml`. Markdown line length is checked by markdownlint. Git
hooks use husky: pre-commit formats the staged files and refuses secret and machine-local paths, commit-msg checks the
message, and pre-push screens the pushed commits. The pull request runs every other check, and Nx runs the tests. Run
`pnpm test` for the quick tests.

Node.js and pnpm versions are pinned with [mise](https://mise.jdx.dev) in `.mise.toml`. Install mise, then run
`pnpm install` from the repository root. oxlint lints, and oxfmt formats. Every app pins exact dependency versions, and
a package shared by two apps has the same version in both. Each version passes the repository soak or is covered by the
waiver register in `pnpm-workspace.yaml`, and has no known advisory.

The `edutech-*` and `knowledge-base-*` apps live here and are standalone. Their behaviour is specified in Gherkin under
[`specs/`](specs/README.md). Their local Postgres databases run from the root Compose files `compose.edutech.yaml` and
`compose.knowledge-base.yaml`.

## Coding Agents

The repository carries agent definitions in [`agents/`](agents/README.md) and skills in
[`.agents/skills/`](.agents/skills/README.md) for Claude Code, Codex, OpenCode, Command Code, Muse, and Pi.

- `pnpm install` generates this machine's agent adapters; `./rhino harness adapters generate` does it by hand.
- To use your own models, copy `repo-config.local.example.yml` to `repo-config.local.yml`.
- To tell agents about your other projects or machines, copy `agent-context.local.example.yml` to
  `agent-context.local.yml`, then check it with `./rhino context list`.

Git ignores both local files.

## Specs

What the software should do is described as Gherkin in [`specs/`](specs/README.md), alongside each non-drill
application's current as-built architecture and separate from the code that implements them.

## Documentation

Human-facing project documentation is organized with the [Diátaxis framework](docs/README.md).

## Contributing

External contributions are currently closed.
