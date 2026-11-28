# E2E Support

Shared helpers for the end-to-end specs. Nothing here is a test; Playwright runs only `*.spec.ts` files.

- `ports.ts` reads the ports and origins of the e2e stack.
- `ui.ts` drives the register and log in pages, and records requests.
