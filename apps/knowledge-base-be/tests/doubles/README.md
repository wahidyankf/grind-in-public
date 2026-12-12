# Test Doubles

Doubles for the unit tests, which reach Postgres, the file system, and the network only through them.

Biome applies the unit-test hermetic rules here too: no Node builtins, no clock, and no randomness.

- `fake_store.ts`, `fake_pool.ts`, and `fake_fs.ts`: in-memory stand-ins for the auth store, the pg pool, and the
  migration file system. Unit tests receive them through their imports.
- `ports.ts`: the one exception. It wires the real argon2 hasher, jose token signer, and zod email validator for the
  unit tests, so they run the same hashing, token, and email rules as production. Taking adapters from here is a
  convention; Biome does not check where a unit test gets its adapters.
