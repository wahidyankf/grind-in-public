import { defineConfig } from "vitest/config";

// Unit tests are hermetic: they reach Postgres, the network and the file system only through test doubles.
// The coverage gate measures this unit run only, over every production file under src.
export default defineConfig({
  test: {
    coverage: {
      exclude: ["src/**/*_tests.ts", "src/**/*.d.ts", "tests/**"],
      include: ["src/**/*.ts"],
      provider: "v8",
      reportOnFailure: true,
      thresholds: { branches: 99, functions: 99, lines: 99, statements: 99 },
    },
    include: ["src/**/*_tests.ts"],
  },
});
