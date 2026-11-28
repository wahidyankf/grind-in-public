# Test Doubles

In-memory stand-ins for ports: the auth store, the pg pool, and the migration file system. Unit tests receive them
through their imports, so the unit test files themselves stay hermetic.
