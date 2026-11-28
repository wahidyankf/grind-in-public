import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Unit tests sit next to the source as src/*_tests.ts(x). biome.json keeps them hermetic.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: ["src/**/*_tests.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // Each exclusion and its reason is listed in README.md.
      exclude: ["src/**/*_tests.{ts,tsx}", "src/**/*.d.ts", "src/routeTree.gen.ts"],
      reportOnFailure: true,
      thresholds: { statements: 99, branches: 99, functions: 99, lines: 99 },
    },
  },
});
