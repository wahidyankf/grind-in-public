import { defineConfig } from "vitest/config";

// Integration tests use real Postgres (DATABASE_URL, or the compose default) and the real server entry.
// They share one database, so files run one at a time.
export default defineConfig({
  test: {
    include: ["tests/integration/**/*_tests.ts"],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
