# Domain

The business rules of the auth context, with no I/O. `auth_model.ts` holds the plain record types, `auth_errors.ts` the
domain errors, `password_policy.ts` the password rule, and `common_passwords.ts` its word list.

## What the checks reject

- Any import that is not relative, such as a package or a Node builtin: `src/architecture_tests.ts`. oxlint also names
  zod, argon2, jose, pg, fastify, and a list of Node builtins, including fs, child_process, crypto, and net.
- Any relative import that leaves this folder, and any import of the application, adapter, config, app, main, entry, or
  migrate modules: `src/architecture_tests.ts`, and oxlint in `.oxlintrc.json`.
- Reads of `process` and calls of `require`: `src/architecture_tests.ts`. oxlint also rejects the globals `process`,
  `fetch`, timers, `XMLHttpRequest`, `WebSocket`, `require`, and `Buffer`.

Test files in this folder get only the hermetic rules; see `tests/README.md`.
