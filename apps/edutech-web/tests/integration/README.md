# Integration Tests

Each `*_tests.ts` file here calls the production server that `tests/support/next-server.ts` starts, over real HTTP on
loopback. The server needs a built `.next`, which the `test:integration` target builds first.
