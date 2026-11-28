# Test Doubles

Fakes that the tests use in place of the real clock, random source, database, and store. They sit outside the
`edutech_be` package, so coverage does not count them.

- `fake_store.py`: an in-memory `AuthStore` that keeps the same rules as the SQL store. - `fake_database.py`: a fake
  engine, connection, and result that record statements and answer from canned rows. - `ports.py`: a manual clock and
  sequential id and token sources for `AuthPorts`.
