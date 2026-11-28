# Integration Tests

Each file renders the real routes with Testing Library in jsdom. It calls the real backend app, which runs in its own
Node process on a loopback port. The backend runs outside jsdom, because jose rejects the byte arrays that jsdom's realm
produces as signing keys.

The proxy file runs Vite's dev server in the Node environment, with the project's proxy table. It fetches `/api/health`
through that server.
