# Test Support

- `backend.ts` starts the backend process, points the web code's `/api` calls at it, and creates accounts for Given
  steps.
- `backend_server.ts` is the backend entry that process runs.
- `fetch_double.ts` stubs the global fetch with one JSON response for unit tests.
- `memory_app.tsx` renders the real route tree on an in-memory history.
- `real_app.tsx` renders the real router on the browser history.
