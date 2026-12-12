# Outbound adapters

Implementations of the application ports: `sql_store.py` (the `AuthStore` port, one transaction per request),
`argon2_passwords.py` and `tokens.py` (hashing), `common_passwords.py` (loads `common_passwords.txt`, the word list),
and `db.py`, `migrations.py` for the database engine and Alembic. Each file holds the only code that knows its library.
