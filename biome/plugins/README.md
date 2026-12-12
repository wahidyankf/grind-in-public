# Biome plugins

GritQL rules that the repository-root Biome config runs. In our checks, Biome 2.5.15 ignored `plugins` and `domains` in
nested configs, so the plugin is declared in the root file.

- `no-clock-new-date.grit`: rejects `new Date()` with no argument in unit tests and test doubles that read the real
  clock. It covers `knowledge-base-be/src/**/*_tests.ts`, `knowledge-base-be/tests/doubles/`,
  `edutech-web/app/**/*_tests.ts(x)`, `edutech-web/domain/**/*_tests.ts`, and `edutech-web/tests/doubles/`. Pass a fixed
  time instead.
