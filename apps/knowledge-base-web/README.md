# knowledge-base-web

The browser app for the knowledge base. It is a TanStack Start app in SPA mode, built with TanStack Router and Query,
React 19, and Vite. It calls the API through `/api`, which the dev and preview servers forward to the backend.

## Test levels

- **Unit**: `src/*_tests.ts(x)`, run by `test:unit` with V8 coverage. oxlint keeps these files hermetic: they may not
  import file, network, process or timer modules, or use the matching globals. A `fetch` double is set with
  `vi.stubGlobal`.
- **Integration**: `tests/integration/*_tests.tsx`, run by `test:integration`. The real router renders the real routes,
  and the real backend app serves loopback HTTP from its own process.
- **End-to-end**: `apps/knowledge-base-web-e2e`, against the production builds of both apps.

## Coverage exclusions

Coverage measures `src/**/*.{ts,tsx}` and must reach 99% for statements, branches, functions and lines. Only these files
are excluded:

- `src/**/*_tests.{ts,tsx}`: category non-production. Test files are not shipped code.
- `src/**/*.d.ts`: category declarative. Type declarations have no runtime statements.
- `src/routeTree.gen.ts`: category generated. It is untracked and ignored by Git. `pnpm run generate` writes it before
  typecheck, lint, test and build; the TanStack Router plugin also writes it on each build.

Test doubles and support code live under `tests/`, outside `src/`, so the coverage set never includes them.

Lint also skips `src/routeTree.gen.ts`, because it is generated output, not authored code. The `next` lint domain is
off, because this app uses TanStack, not Next.js.
