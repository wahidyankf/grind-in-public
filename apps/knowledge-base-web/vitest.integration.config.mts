import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Integration tests render the real routes with Testing Library in jsdom, and call the real backend app over loopback.
// Each file starts its own backend, so files run one at a time.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: ["tests/integration/*_tests.tsx"],
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
