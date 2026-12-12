# Biome plugins

GritQL rules that the repository-root Biome config runs. Biome reads `plugins` and `domains` only from the root config,
so the plugin is declared there.

- `no-clock-new-date.grit`: unit tests and test doubles of knowledge-base-be and edutech-web may not call `new Date()`
  with no argument, because that reads the real clock. Pass a fixed time instead.
