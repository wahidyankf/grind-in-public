---
description: >-
  States the JavaScript and TypeScript toolchain rules this repository enforces, numbered 1 to 15, with the oxlint
  exception classes.
when_to_use: >-
  Use when changing the package manager, Node.js pin, lint, format, type-check, or an oxlint exception, or when a
  js-toolchain or oxlint message cites a rule number.
---

# JavaScript Toolchain

Every JavaScript and TypeScript project uses one toolchain: pnpm for packages, mise for the Node.js version, oxlint for
linting, oxfmt for formatting, and `tsc` for type checks. Volta, nvm, fnm, `.nvmrc`, npm, Yarn, ESLint, Prettier, and
Biome are retired. The `js-toolchain` gate runs `scripts/check-js-toolchain.mjs` over tracked files. The rule numbers
below are the ones its messages cite.

## Package Manager and Node.js

**1.** `package.json` sets `packageManager` to one exact pnpm version. Violated when it is absent, names another
manager, or holds a range.

**2.** The repository commits `pnpm-lock.yaml` and no other lockfile. Violated when that file is missing, or
`package-lock.json`, `yarn.lock`, or `npm-shrinkwrap.json` is tracked.

**3.** `pnpm-workspace.yaml` sets `minimumReleaseAge: 10080`, which is seven days in minutes. The toolchain pins (pnpm,
oxlint, oxlint-tsgolint, oxfmt, mise, and typescript) need only that seven-day floor and an advisory check. Other
dependencies keep the sixty-day soak in [Dependency Bump Policy](dependency-bump-policy.md). Violated when the key is
absent or lower, or a toolchain pin fails the advisory check.

**4.** CI runs `pnpm install --frozen-lockfile` as the only command of its step. Each job that provisions Node.js runs
`scripts/retire-ci-node-npm.py` directly after provisioning, and the frozen install directly after that, so no bundled
`npm` or `npx` launcher remains. Violated when an install omits `--frozen-lockfile`, runs `npm`, `yarn`, or a bare
`pnpm install`, shares its step with another command, or the retirement is missing or moved. The checker does not read
script files, command names held in variables, or actions other than `setup-node` and `mise-action`.

**5.** The pull-request gate runs `pnpm audit --audit-level=low`, and its exit code decides the gate. Violated when no
gate runs it, or its step ignores the exit code.

**6.** `.mise.toml` is the only source of the Node.js version, with rule 14 as the sole exception. Violated when
`.nvmrc`, `.node-version`, a `volta` field, or another step sets a Node.js version.

## Linting and Formatting

**7.** oxlint runs all seven categories at `error`: correctness, suspicious, pedantic, perf, style, restriction, and
nursery. Type-aware checks are on, and the lint script passes `--deny-warnings`. Violated when a category is not
`error`, or a type-aware check or the flag is missing.

**8.** A line-level disable names exactly one rule and gives its reason on the same line, as
`oxlint-disable-next-line <rule> -- <reason>`. A file-wide disable, or a suppression or baseline file that hides
findings in bulk, is forbidden. Violated when a directive names no rule, several rules, or no reason.

**9.** oxfmt is the only formatter for JavaScript, TypeScript, JSON, and Markdown. Violated when another formatter runs
on those files or is configured for them.

**10.** The pull-request gate runs `oxfmt --check` and fails on any unformatted file. Pre-commit may format staged
files. Violated when the gate writes files instead of checking them.

**13.** A rule may be off in `.oxlintrc.json` only as an entry of the Exception Catalog, under one of five class
headings, each with a one-line reason comment directly above it:

- (a) it contradicts another enabled rule or oxfmt;
- (b) it bans a language feature the code legitimately uses;
- (c) it bans the platform the code runs on, and an `overrides` entry scopes it to the paths that run there, such as
  Node standard-library, synchronous, or process rules in Node tooling;
- (d) a layout, declaration-form, ordering, length, or description style rule whose compliant form is a contested style
  choice; a rule with a safe autofix is fixed, not exempted;
- (e) a typed rule beyond the recommended typed set, on untyped JavaScript, where `tsc checkJs` owns type soundness.

An options relaxation, such as `capitalized-comments` with `ignoreConsecutiveComments`, carries the same reason comment.
Violated when a rule is off with no class heading, a heading names another class, a reason is missing or runs past one
line, a class (c) rule is off outside a scoped override, or a rule with a safe autofix is off under class (d).

## Remaining Tools, Docker, and Teaching

**11.** A tool outside the four runs only where it checks a property the four do not, such as `markdownlint-cli2` for
Markdown and `tsc` for types. Violated when such a tool formats JavaScript, TypeScript, JSON, or Markdown, or a second
linter reruns the oxlint rules.

**12.** Teaching content about npm, Volta, ESLint, Prettier, or Biome may show their commands where that tool is the
subject. Violated when such a command is presented as how this repository runs a task.

**14.** A Dockerfile may take Node.js from the official `node` image. Its `FROM` tag names the exact `.mise.toml`
version, with a `@sha256:` digest where the repository digest-pins images. Violated when the tag is a range, `latest`,
or another version, a required digest is missing, or Node.js comes from apt, a download, or a version manager.

**15.** `package.json` pins `typescript` to one exact version. `tsconfig.json` sets `allowJs`, `checkJs`, `strict`, and
`noUncheckedIndexedAccess` to `true`, and the pull-request gate runs `tsc -p tsconfig.json` as `js-typecheck`. Violated
when the pin is a range, an option is missing, or no gate runs the check.

## Enforcement

Rules 1 to 3, 5 to 10, 14, and 15 are gated: a check on the pull request fails when they are violated. Rules 4, 11, and
13 are partly covered, so review judges the rest. Rule 12 is unenforced by decision, since a reviewer judges each
document's subject.
