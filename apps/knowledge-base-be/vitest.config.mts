import { defineConfig } from "vitest/config";

// Unit tests are hermetic: they reach Postgres, the network and the file system only through test doubles.
// The coverage gate measures this unit run only, over every production file under src.
export default defineConfig({
  test: {
    include: ["src/**/*_tests.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*_tests.ts", "src/**/*.d.ts", "tests/**"],
      reportOnFailure: true,
      thresholds: { statements: 99, branches: 99, functions: 99, lines: 99 },
    },
  },
});
