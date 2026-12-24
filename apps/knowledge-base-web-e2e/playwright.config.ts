import { defineConfig, devices } from "@playwright/test";
import { API_ORIGIN, API_PORT, WEB_ORIGIN, WEB_PORT } from "./tests/support/ports";

// The API gets its port from the e2e settings and its other settings from its own defaults, so the
// token lifetime and secret the tests expect are the backend's defaults.
// Playwright merges the process environment into each web server's, so an empty DATABASE_URL is removed here,
// as if unset.
if (process.env.DATABASE_URL === "") {
  delete process.env.DATABASE_URL;
}

const apiEnv: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined)
  ),
  PORT: String(API_PORT),
};
delete apiEnv.ACCESS_TOKEN_TTL_SECONDS;
delete apiEnv.JWT_SECRET;
delete apiEnv.NODE_ENV;

const CI_RETRIES = 2;

// Tests run against the production builds, so they match what ships.
// Both servers refuse to start on a port that is already in use, and no server is reused.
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
    baseURL: WEB_ORIGIN,
    trace: "on-first-retry",
  },
  webServer: [
    {
      command: "pnpm -C ../knowledge-base-be run build && pnpm -C ../knowledge-base-be run start",
      env: apiEnv,
      reuseExistingServer: false,
      timeout: 240_000,
      // Wait for the health check, not just an open port, so tests start only when the API is ready.
      url: `${API_ORIGIN}/api/health`,
    },
    {
      // The preview server forwards /api to the API port, and --strictPort fails the run if the port is taken.
      command: `pnpm -C ../knowledge-base-web run build && pnpm -C ../knowledge-base-web exec vite preview --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      env: { ...process.env, KB_API_PORT: String(API_PORT) },
      reuseExistingServer: false,
      timeout: 240_000,
      url: `${WEB_ORIGIN}/api/health`,
    },
  ],
});
