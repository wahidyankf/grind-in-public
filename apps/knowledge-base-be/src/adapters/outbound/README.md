# Outbound adapters

Implementations of the application ports: `argon2_passwords.ts` (hashing), `jose_tokens.ts` (access tokens),
`zod_email.ts` (the email rule), `sql_store.ts` (the `AuthStore` port), `db.ts` (the connection pool), and `clock.ts`
(the system clock). Each file holds the only code that knows its library.
