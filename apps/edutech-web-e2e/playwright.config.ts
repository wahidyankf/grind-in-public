import { defineConfig, devices } from "@playwright/test";

// The run's own port. An occupied port must fail the run, so set E2E_PORT to a free one.
const DEFAULT_PORT = 3000;
const MAX_PORT = 65_535;
const CI_RETRIES = 2;
const port = Number(process.env.E2E_PORT ?? DEFAULT_PORT);
if (!Number.isInteger(port) || port < 1 || port > MAX_PORT) {
  throw new Error(`E2E_PORT must be a TCP port number, got "${process.env.E2E_PORT}"`);
}

// Tests run against the production build, so they match what ships.
export default defineConfig({
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  reporter: "list",
  retries: process.env.CI !== undefined && process.env.CI !== "" ? CI_RETRIES : 0,
  testDir: "./tests",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "on-first-retry",
  },
  webServer: {
    command: ["pnpm -C ../edutech-web run build", `pnpm -C ../edutech-web exec next start --port ${port}`].join(" && "),
    // Never reuse a server already listening on the port: it may be another app, and its tests would pass for ours.
    reuseExistingServer: false,
    timeout: 240_000,
    // Wait for the health check, not just an open port, so tests start only when the app is ready.
    url: `http://localhost:${port}/api/health`,
  },
});
