import type { Pool } from "pg";
import { jwtVerify } from "jose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_DATABASE_URL, DEVELOPMENT_JWT_SECRET, redactDatabaseUrl } from "../../src/config.js";
import { databaseUrl, openPool, removeAccount, startServer, stopServer, waitUntilHealthy } from "./support.js";

function isSession(value: unknown): value is { accessToken: string; expiresIn: number; user: { id: string } } {
  return (
    typeof value === "object" &&
    value !== null &&
    "accessToken" in value &&
    typeof value.accessToken === "string" &&
    "expiresIn" in value &&
    typeof value.expiresIn === "number" &&
    "user" in value &&
    typeof value.user === "object" &&
    value.user !== null &&
    "id" in value.user &&
    typeof value.user.id === "string"
  );
}

const EMAIL = "config-check@example.com";
const PASSWORD = "correct horse battery";
const CUSTOM_SECRET = "c".repeat(32);

let pool: Pool;

beforeAll(() => {
  pool = openPool();
});

afterAll(async () => {
  await pool.end();
});

// Registers and logs in on the running server, then checks the token's signature and lifetime.
async function registerLoginAndCheckToken(port: number, secret: string, lifetimeSeconds: number): Promise<void> {
  await removeAccount(pool, EMAIL);
  const base = `http://localhost:${port}/api/auth`;
  const json = { "content-type": "application/json" };
  const credentials = JSON.stringify({ email: EMAIL, password: PASSWORD });
  const registered = await fetch(`${base}/register`, {
    body: credentials,
    headers: json,
    method: "POST",
  });
  expect(registered.status).toBe(201);
  const login = await fetch(`${base}/login`, {
    body: credentials,
    headers: json,
    method: "POST",
  });
  expect(login.status).toBe(200);
  const body: unknown = await login.json();
  if (!isSession(body)) {
    throw new Error("login response has no session");
  }
  expect(body.expiresIn).toBe(lifetimeSeconds);
  const { payload } = await jwtVerify(body.accessToken, new TextEncoder().encode(secret));
  expect(payload.sub).toBe(body.user.id);
  expect((payload.exp ?? 0) - (payload.iat ?? 0)).toBe(lifetimeSeconds);
}

describe("startup configuration", () => {
  // @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: Startup settings default to local values and are read from the environment
  it("listens on port 8200 and uses the local database address when no setting is given", async () => {
    expect.hasAssertions();
    const server = startServer({});
    try {
      await waitUntilHealthy(server, 8200);
      expect(server.stdout()).toContain(`"database":"${redactDatabaseUrl(DEFAULT_DATABASE_URL)}"`);
    } finally {
      await stopServer(server);
    }
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: Startup settings default to local values and are read from the environment
  it("signs tokens with the development secret and a 900 second lifetime when neither is set", async () => {
    expect.hasAssertions();
    const server = startServer({ DATABASE_URL: databaseUrl });
    try {
      await waitUntilHealthy(server, 8200);
      await registerLoginAndCheckToken(8200, DEVELOPMENT_JWT_SECRET, 900);
    } finally {
      await stopServer(server);
    }
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: Startup settings default to local values and are read from the environment
  it("reads the database address, port, secret and token lifetime from the environment", async () => {
    expect.hasAssertions();
    const server = startServer({
      ACCESS_TOKEN_TTL_SECONDS: "60",
      DATABASE_URL: databaseUrl,
      JWT_SECRET: CUSTOM_SECRET,
      PORT: "9000",
    });
    try {
      await waitUntilHealthy(server, 9000);
      expect(server.stdout()).toContain(`"database":"${redactDatabaseUrl(databaseUrl)}"`);
      await registerLoginAndCheckToken(9000, CUSTOM_SECRET, 60);
    } finally {
      await stopServer(server);
    }
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: A non-integer or non-positive PORT or token lifetime stops startup with an error
  it.each([
    ["PORT", "abc"],
    ["PORT", "0"],
    ["ACCESS_TOKEN_TTL_SECONDS", "0"],
    ["ACCESS_TOKEN_TTL_SECONDS", "1.5"],
  ])("stops at startup with an error when %s is %s", async (variable, value) => {
    expect.hasAssertions();
    const server = startServer({
      DATABASE_URL: databaseUrl,
      [variable]: value,
    });
    await expect(server.exited).resolves.not.toBe(0);
    expect(server.stderr()).toContain(`${variable} must be a positive integer`);
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: Production refuses to start without a JWT_SECRET of at least 32 characters
  it.each([
    ["JWT_SECRET is not set", {}],
    ["JWT_SECRET is 31 characters long", { JWT_SECRET: "s".repeat(31) }],
  ])("stops at startup in production when %s", async (_label, secret) => {
    expect.hasAssertions();
    const server = startServer({
      DATABASE_URL: databaseUrl,
      NODE_ENV: "production",
      ...secret,
    });
    await expect(server.exited).resolves.not.toBe(0);
    expect(server.stderr()).toContain("JWT_SECRET must be at least 32 characters in production");
  });
});
