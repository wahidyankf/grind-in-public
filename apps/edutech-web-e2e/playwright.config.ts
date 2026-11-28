import { defineConfig, devices } from "@playwright/test";

// The run's own port. An occupied port must fail the run, so set E2E_PORT to a free one.
const port = Number(process.env.E2E_PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(
    `E2E_PORT must be a TCP port number, got "${process.env.E2E_PORT}"`,
  );
}

// Tests run against the production build, so they match what ships.
export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: [
      "npm --prefix ../edutech-web run build",
      `npm --prefix ../edutech-web run start -- --port ${port}`,
    ].join(" && "),
    // Wait for the health check, not just an open port, so tests start only when the app is ready.
    url: `http://localhost:${port}/api/health`,
    // Never reuse a server already listening on the port: it may be another app, and its tests would pass for ours.
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
