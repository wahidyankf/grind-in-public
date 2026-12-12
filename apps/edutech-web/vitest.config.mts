import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        // The real font loader fetches font files; unit tests use a double instead.
        find: /^next\/font\/google$/,
        replacement: fileURLToPath(new URL("./tests/doubles/next-font-google.ts", import.meta.url)),
      },
    ],
  },
  test: {
    environment: "jsdom",
    // Unit tests sit next to the source as *_tests.ts(x) under app/ and domain/.
    include: ["app/**/*_tests.{ts,tsx}", "domain/**/*_tests.ts"],
    coverage: {
      provider: "v8",
      include: ["app/**/*.{ts,tsx}", "domain/**/*.ts"],
      exclude: ["**/*_tests.{ts,tsx}", "**/*.d.ts", "next-env.d.ts"],
      reportOnFailure: true,
      thresholds: {
        statements: 99,
        branches: 99,
        functions: 99,
        lines: 99,
      },
    },
  },
});
