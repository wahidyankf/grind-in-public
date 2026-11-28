# Test Support

`next-server.ts` is the global setup of the integration config. It picks a free loopback port, starts `next start`,
waits for `/api/health`, shares the base URL with the tests, and stops the server when the run ends.
