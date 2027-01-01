---
description: >-
  States what each Git hook runs and which workflow job runs each gate registry entry.
when_to_use: >-
  Use when changing a Git hook, a gate registry entry, or a workflow job.
---

# Git Hooks and the Gate Registry

- `pre-commit` runs `./rhino gate run --surface pre-commit`, which formats only the staged files
  (`scripts/format-staged.sh`), then refuses a forbidden path in the index (`scripts/check-tracked-paths.sh`).
- `commit-msg` runs `./rhino gate run --surface commit-msg --message-file <file>`, which checks the message as
  Conventional Commits (`scripts/check-commit-message.sh`).
- `pre-push` runs the `public-safety-range` entry only, which scans the pushed range (`scripts/public-safety/check.sh`).

The hooks hold no command list of their own. The one declaration is the gate registry in `repo-config.yml`
(`gates.entries` and `gates.wiring`). Every other check runs on the pull request, through the `quality-gate` job.

A local equivalent of a pull request run is:

```bash
./rhino gate run --surface pull-request --base <sha> --head <sha>
```

## Workflow Jobs

The 38 pull-request entries run in these jobs:

- `checks`: public-safety-tree, public-safety-tests, repo-config, js-toolchain, js-toolchain-tests, js-typecheck,
  js-audit, oxlint, hermetic-clock, hermetic-clock-tests, internal-link, mermaid, markdownlint, format-check,
  python-format, british-spelling, hooks-health, behaviour-coverage, staged-environment, word-budget,
  tracked-paths-tests, protected-paths-ignore-tests, and format-staged-tests.
- `commit-messages`: commit-message, commit-history, public-safety-range, public-safety-message.
- `verify-clean`: format-staged, then a failure if the replay changed any file.
- `quick-<project>` and `integration-<project>`: one job for each quick and integration entry.

Each integration job runs its suite through `scripts/tee-output.sh`, which keeps the full output in
`local-tmp/gate-logs/`, and a failing job prints the end of that log and uploads it.

The `checks` job installs the pinned ripgrep from `.mise.toml`, which the protected-path ignore test requires.

The scheduled surface runs the three end-to-end entries in `.github/workflows/main-test.yml`: on each push to `main`,
once a day, and on manual dispatch.

[Gate Inventory](gate-inventory.md) lists every entry.
