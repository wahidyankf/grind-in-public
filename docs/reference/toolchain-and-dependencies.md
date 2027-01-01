---
description: >-
  States the toolchain pins, dependency rules, and the versions held back on purpose.
when_to_use: >-
  Use when adding or bumping a dependency, or changing a toolchain, lint, or TypeScript setting.
---

# Toolchain and Dependencies

- mise pins Node.js, pnpm, and ripgrep in `.mise.toml`. The root `package.json` sets `packageManager` to the same pnpm
  version, and `engines.node` sets the allowed Node.js range. There is no `.nvmrc`. CI reads the same pins. ripgrep is
  the search tool that `scripts/protected-paths-ignore.test.sh` needs. It takes the normal sixty-day soak, not the
  seven-day toolchain floor.
- One root `pnpm-lock.yaml` serves every app. Run `pnpm install` from the repository root. CI runs
  `pnpm install --frozen-lockfile` after mise provisions Node.js, and first retires the npm and npx launchers that
  Node.js bundles, with `scripts/retire-ci-node-npm.py`.
- `pnpm-workspace.yaml` sets `minimumReleaseAge: 10080`, seven days in minutes, as the floor for every version the
  lockfile installs. The sixty-day soak in the [Dependency Bump Policy](dependency-bump-policy.md) still decides which
  version a bump may choose, except the toolchain pins, which take the seven-day floor that policy records.
- Pin each application dependency in `package.json` and in each Python `pyproject.toml` to one exact version, with no
  range operator, as the Dependency Bump Policy requires. A Python pin is written `==<version>`. A package used by more
  than one app uses the same version. Toolchain pins are exact.
- Pick a release that passes the repository soak, or for a toolchain pin the seven-day floor above, has no known
  advisory, and is the latest LTS when an LTS exists. Check with `pnpm view <package> time` and `pnpm audit`. Never run
  `pnpm audit --fix --force`.
- Keep one copy of each shared package at the root. After a change, run `pnpm why <package>` and look for stale copies
  under `apps/*/node_modules`. A second React copy causes "Invalid hook call".
- oxlint is the only linter. The root `.oxlintrc.json` holds the strict profile, and each app lints with
  `oxlint -c ../../.oxlintrc.json --deny-warnings --type-aware`. oxfmt is the only formatter for JavaScript, TypeScript,
  JSON, and Markdown. There is no ESLint, Biome, or Prettier.
- Each JS app has its own self-contained `tsconfig.json`. No app extends the root `tsconfig.base.json`.

Versions held back on purpose. Check the reason before you bump them:

- `@types/node` stays on 24 to match the Node 24 LTS runtime.
- `pnpm audit --audit-level=low` reports no known vulnerabilities on the committed lockfile. The overrides in
  `pnpm-workspace.yaml` clear the advisories that `markdownlint-cli2` and `undici` once carried.
- `nx` findings are cleared by scoped overrides, `nx>minimatch` 11.0.10 and `nx>semver` 7.8.6, under the owner's soak
  waiver recorded in `pnpm-workspace.yaml`.
- `node-pg-migrate` is not used. Its `glob` dependency has an open advisory, so `knowledge-base-be` runs its own small
  migration runner (`src/migrate.ts`).
- The rules the `js-toolchain` gate checks, numbered as its messages cite them, are in
  [JavaScript Toolchain](javascript-toolchain.md).
