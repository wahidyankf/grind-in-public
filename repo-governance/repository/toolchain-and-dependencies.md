---
description: >-
  States the toolchain pins, dependency rules, and the versions held back on purpose.
when_to_use: >-
  Use when adding or bumping a dependency, or changing a toolchain, lint, or TypeScript setting.
---

# Toolchain and Dependencies

- Volta pins Node and npm in the root `package.json` (`volta.node`, `volta.npm`). `engines.node` sets the allowed range.
  There is no `.nvmrc`. CI reads the same pin.
- One root `package-lock.json` serves every app. Run `npm install` from the repository root.
- Use caret ranges (`^`) in `package.json`, as in the `super-*` reference repository. A package used by more than one
  app uses the same range.
- Pick a release that is more than 7 days old, has no known advisory, and is the latest LTS when an LTS exists. Check
  with `npm view <package> time` and `npm audit`. Never run `npm audit fix --force`.
- Keep one copy of each shared package at the root. After a change, run `npm ls <package>` and look for stale copies
  under `apps/*/node_modules`. A second React copy causes "Invalid hook call".
- Biome is the only TypeScript linter. The root `biome.json` is shared, and each app has a nested `biome.json` with
  `"root": false` and `"extends": "//"`. In our checks, Biome 2.5.15 ignored `domains` and `plugins` in a nested file,
  so the `types` domain and the Grit plugins (clock and entropy) live in the root file. A nested file adds rules and
  overrides. Size limits (300 lines per file, 50 per function) are Biome rules. Python uses ruff, whose D1 rules require
  docstrings, and `edutech-be` checks the same size limits in a unit test.
- Each JS app has its own self-contained `tsconfig.json`. No app extends the root `tsconfig.base.json`.

Versions held back on purpose. Check the reason before you bump them:

- `@types/node` stays on 24 to match the Node 24 LTS runtime.
- `npm audit` reports findings in root tooling: `markdownlint-cli2` and its chain, `nx`, and `undici`. The offered fixes
  are downgrades or major upgrades, so they are not applied without a separate review.
- `node-pg-migrate` is not used. Its `glob` dependency has an open advisory, so `knowledge-base-be` runs its own small
  migration runner (`src/migrate.ts`).
