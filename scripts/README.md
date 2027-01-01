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
- [check-hermetic-clock.mjs](check-hermetic-clock.mjs): refuses `new Date()` with no argument in the unit-test scopes
  that the `.oxlintrc.json` override of `wkf/no-clock-new-date` names. Its test is
  [check-hermetic-clock.test.mjs](check-hermetic-clock.test.mjs).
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
- [protected-paths.json](protected-paths.json): the protected path policy. Git must ignore each protected path, and a
  search must not list one. [protected-paths-ignore.test.sh](protected-paths-ignore.test.sh) checks both, and needs
  ripgrep.
