---
description: >-
  Lists every gate registry entry, the surface where it runs, and what it checks.
when_to_use: >-
  Use when looking up a gate, or after changing the gate registry in repo-config.yml.
---

# Gate Inventory

Each row is one gate: a registry entry from `repo-config.yml`, with the surface where it runs.

| Surface      | Entry id                       | What it checks                                                     |
| ------------ | ------------------------------ | ------------------------------------------------------------------ |
| pre-commit   | format-staged                  | oxfmt on the staged files only                                     |
| pre-commit   | staged-environment             | Refuses a secret, environment, or machine-local path in the index  |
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
| pull-request | js-toolchain                   | `scripts/check-js-toolchain.mjs`: pins, soak, oxlint exceptions    |
| pull-request | js-toolchain-tests             | Regression tests of the JS toolchain check                         |
| pull-request | js-typecheck                   | `tsc -p tsconfig.json`                                             |
| pull-request | js-audit                       | `pnpm audit --audit-level=low`                                     |
| pull-request | oxlint                         | `pnpm run lint`: oxlint, type-aware, denying warnings              |
| pull-request | hermetic-clock                 | `scripts/check-hermetic-clock.mjs`: no zero-argument new Date()    |
| pull-request | hermetic-clock-tests           | Regression tests of the clock check and the wkf oxlint rules       |
| pull-request | internal-link                  | `./rhino md internal-link validate`                                |
| pull-request | mermaid                        | `./rhino md mermaid validate`                                      |
| pull-request | markdownlint                   | Markdown line length (markdownlint-cli2)                           |
| pull-request | format-check                   | `oxfmt --check .`                                                  |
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
| pull-request | staged-environment             | The same refusal over the whole tracked tree                       |
| pull-request | word-budget                    | At most 1000 words in each agent-facing document                   |
| pull-request | harness-adapters               | `./rhino harness adapters validate`                                |
| pull-request | tracked-paths-tests            | Regression tests of the tracked-path guard                         |
| pull-request | local-adapters-tests           | Adapter generation script and its hook bindings                    |
| pull-request | format-staged-tests            | Regression tests of the staged formatter                           |
| pull-request | pi-agent-policy-tests          | The Pi protected-path extension                                    |
| pull-request | remote-dispatch-refusal        | The remote-dispatch rule keeps each refusal                        |
| pull-request | remote-dispatch-tests          | Regression tests of that check                                     |
| scheduled    | e2e-edutech-be                 | Pytest end-to-end tests, after Postgres starts                     |
| scheduled    | e2e-edutech-web                | Playwright end-to-end suite                                        |
| scheduled    | e2e-knowledge-base             | Playwright suite, after the backend migrates                       |
