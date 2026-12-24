import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Unit tests sit next to the source as src/*_tests.ts(x). .oxlintrc.json keeps them hermetic.
export default defineConfig({
  plugins: [react()],
  test: {
    coverage: {
      // Each exclusion and its reason is listed in README.md.
      exclude: ["src/**/*_tests.{ts,tsx}", "src/**/*.d.ts", "src/routeTree.gen.ts"],
      include: ["src/**/*.{ts,tsx}"],
      provider: "v8",
      reportOnFailure: true,
      thresholds: { branches: 99, functions: 99, lines: 99, statements: 99 },
    },
    environment: "jsdom",
    include: ["src/**/*_tests.{ts,tsx}"],
  },
});
