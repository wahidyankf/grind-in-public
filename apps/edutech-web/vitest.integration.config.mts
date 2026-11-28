import { defineConfig } from "vitest/config";

// Integration tests call the production server over loopback HTTP. The global setup starts it
// after test:integration has built the app, and stops it when the run ends.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/integration/*_tests.ts"],
    globalSetup: ["tests/support/next-server.ts"],
    testTimeout: 30_000,
  },
});
