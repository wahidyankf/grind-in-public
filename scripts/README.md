# Scripts

This directory is reserved for small, repository-local automation scripts that do not belong to an Nx project or a Git
hook.

Keep scripts focused, portable, and well commented. Prefer adding repeatable development tasks as Nx `command` targets;
place hook orchestration in `.husky/`.

Before adding a script, check whether an existing command or a declared validator already provides the needed repository
validation.

## Directory Map

- [format-staged.sh](format-staged.sh): formats the staged files with oxfmt. The pre-commit gate runs it, and the pull
  request replays it.
- [check-commit-message.sh](check-commit-message.sh): checks one commit message with commitlint. The commit-msg hook and
  the pull request run it.
- [check-commit-range.sh](check-commit-range.sh): checks each commit in a range with commitlint, one commit at a time.
- [check-spelling.sh](check-spelling.sh): fails on forbidden non-British spellings in `apps`, `specs`, `scripts`, and
  `.husky`.
- [check-hooks.sh](check-hooks.sh): checks that Git runs the husky hooks and that each hook file is executable.
- [tee-output.sh](tee-output.sh): runs one command, streams its output, and keeps the whole output in a log file. The
  integration gates run through it, so a failing pull-request job can show and upload its log.
- [workflow-contract.test.mjs](workflow-contract.test.mjs): checks what the workflows rely on: that each binary run
  through `pnpm exec` resolves, and that each compose service is a Postgres service, healthy only once it accepts TCP
  connections, or listed as a non-database service. No pull request runs an end-to-end suite, since its quick e2e jobs
  only typecheck and lint those packages. Only `main-test.yml` installs the browser and runs them. Each backend's
  pull-request integration job starts its Postgres through its `db:up` target, which runs
  `docker compose -f compose.<name>.yaml up -d --wait`.
- [public-safety/](public-safety/README.md): the public-safety scanner, with its regression tests under
  `public-safety/tests/`.
- [check-tracked-paths.sh](check-tracked-paths.sh): refuses a secret, environment, or machine-local path anywhere in the
  Git index. The pre-commit hook and the pull request run it; [check-tracked-paths.test.sh](check-tracked-paths.test.sh)
  is its test.
- [generate-local-adapters.sh](generate-local-adapters.sh): generates this machine's agent adapters without ever failing
  its caller. [generate-local-adapters.test.sh](generate-local-adapters.test.sh) is its test.
- [agent-secret-guard.mjs](agent-secret-guard.mjs): classifies a tool call against the agent path policy. The Pi
  extension uses it; [pi-agent-policy.test.sh](pi-agent-policy.test.sh) is the test.
- [check-remote-dispatch-refusal.sh](check-remote-dispatch-refusal.sh): checks that the remote-dispatch rule keeps each
  target and refusal obligation. [check-remote-dispatch-refusal.test.sh](check-remote-dispatch-refusal.test.sh) is its
  test.
