# Domain

The business rules of the auth context, with no I/O. `auth_model.ts` holds the plain record types, `auth_errors.ts` the
domain errors, `password_policy.ts` the password rule, and `common_passwords.ts` its word list. This layer imports
nothing outside itself. The boundary lint in `biome.json` fails a change that adds an import.
