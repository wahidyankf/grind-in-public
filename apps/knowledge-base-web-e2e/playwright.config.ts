import { defineConfig, devices } from "@playwright/test";
import {
  API_ORIGIN,
  API_PORT,
  WEB_ORIGIN,
  WEB_PORT,
} from "./tests/support/ports";

const { CI } = process.env;

// The API gets its port from the e2e settings and its other settings from its own defaults, so the
// token lifetime and secret the tests expect are the backend's defaults.
const apiEnv: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  ),
  PORT: String(API_PORT),
};
for (const name of ["ACCESS_TOKEN_TTL_SECONDS", "JWT_SECRET", "NODE_ENV"]) {
  delete apiEnv[name];
}

// Tests run against the production builds, so they match what ships.
// Both servers refuse to start on a port that is already in use, and no server is reused.
export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!CI,
  retries: CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: WEB_ORIGIN,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command:
        "npm --prefix ../knowledge-base-be run build && npm --prefix ../knowledge-base-be run start",
      env: apiEnv,
      // Wait for the health check, not just an open port, so tests start only when the API is ready.
      url: `${API_ORIGIN}/api/health`,
      reuseExistingServer: false,
      timeout: 240_000,
    },
    {
      // The preview server forwards /api to the API port, and --strictPort fails the run if the port is taken.
      command: `npm --prefix ../knowledge-base-web run build && npm --prefix ../knowledge-base-web run start -- --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      env: { ...process.env, KB_API_PORT: String(API_PORT) },
      url: `${WEB_ORIGIN}/api/health`,
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
