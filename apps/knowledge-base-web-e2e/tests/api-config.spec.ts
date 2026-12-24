import { type ChildProcess, spawn } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:net";
import path from "node:path";
import { expect, test } from "@playwright/test";

// The built backend entry, which `npm run start` runs. The web and API servers start before these tests.
const BACKEND_ENTRY = path.resolve(__dirname, "../../knowledge-base-be/dist/main.js");
const DEVELOPMENT_SECRET = "development-only-secret-do-not-use-in-production";
const CUSTOM_SECRET = "c".repeat(32);
const PASSWORD = "correct horse battery";
// The compose database, unless DATABASE_URL names another. It spells the host as an address, unlike the backend's
// default, so a case that expects it still shows that the server read the variable.
// An empty DATABASE_URL counts as unset, so the server never gets an empty address.
const DEFAULT_HOST_DATABASE_URL = "postgresql://knowledge_base_be:knowledge_base_be@127.0.0.1:5232/knowledge_base_be";
const configuredDatabaseUrl = process.env.DATABASE_URL;
const HOST_DATABASE_URL =
  configuredDatabaseUrl === undefined || configuredDatabaseUrl === ""
    ? DEFAULT_HOST_DATABASE_URL
    : configuredDatabaseUrl;

interface Server {
  child: ChildProcess;
  output: () => string;
  errors: () => string;
  exited: Promise<number | null>;
}

// Starts the built backend in a child process that inherits only PATH and the given variables.
function startServer(env: Record<string, string>): Server {
  const child = spawn(process.execPath, [BACKEND_ENTRY], {
    env: { PATH: process.env.PATH ?? "", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  let errors = "";
  child.stdout.on("data", (chunk: Buffer) => {
    output += chunk.toString();
  });
  child.stderr.on("data", (chunk: Buffer) => {
    errors += chunk.toString();
  });
  const exited = new Promise<number | null>((resolve) => {
    child.on("exit", (code) => {
      resolve(code);
    });
  });
  return { child, errors: () => errors, exited, output: () => output };
}

// The settings every case shares: the host database, plus what the case itself sets.
function envWith(extra: Record<string, string>): Record<string, string> {
  return { DATABASE_URL: HOST_DATABASE_URL, ...extra };
}

// The address as the server logs it, with the user name and password removed.
function redacted(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.username = "";
  url.password = "";
  return url.toString();
}

// Waits until the server logs its port and answers its health check, or fails if it exits first.
async function waitUntilListening(server: Server, port: number): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null) {
      throw new Error(`server exited with ${server.child.exitCode}: ${server.errors()}`);
    }
    if (server.output().includes(`:${port}`)) {
      const response = await fetch(`http://localhost:${port}/api/health`).catch(() => null);
      if (response?.status === 200) {
        return;
      }
    }
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 200);
    });
  }
  throw new Error(`server did not listen on ${port}: ${server.errors()}`);
}

// Resolves with the exit code, and fails if the server is still running after 20 seconds.
async function waitForExit(server: Server): Promise<number | null> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error("server kept running"));
    }, 20_000);
  });
  try {
    return await Promise.race([server.exited, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function stopServer(server: Server): Promise<void> {
  if (server.child.exitCode === null) {
    server.child.kill("SIGTERM");
  }
  await server.exited;
}

// Asks the operating system for a port that is free now.
async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      if (typeof address !== "object" || address === null) {
        reject(new Error("no port was assigned"));
        return;
      }
      probe.close(() => {
        resolve(address.port);
      });
    });
  });
}

/**
 * @param {unknown} value
 * @returns {value is { accessToken: string; expiresIn: number }}
 */
function isLogin(value: unknown): value is { accessToken: string; expiresIn: number } {
  return (
    typeof value === "object" &&
    value !== null &&
    "accessToken" in value &&
    typeof value.accessToken === "string" &&
    "expiresIn" in value &&
    typeof value.expiresIn === "number"
  );
}

// Registers an account and logs in on the running server, as a client would.
async function registerAndLogIn(port: number): Promise<{ accessToken: string; expiresIn: number }> {
  const base = `http://localhost:${port}/api/auth`;
  const json = { "content-type": "application/json" };
  const credentials = JSON.stringify({
    email: `config.${randomUUID()}@example.test`,
    password: PASSWORD,
  });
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
  if (!isLogin(body)) {
    throw new Error("login response has no access token");
  }
  return body;
}

/**
 * @param {unknown} value
 * @returns {value is { iat: number; exp: number }}
 */
function isTimes(value: unknown): value is { iat: number; exp: number } {
  return (
    typeof value === "object" &&
    value !== null &&
    "iat" in value &&
    typeof value.iat === "number" &&
    "exp" in value &&
    typeof value.exp === "number"
  );
}

// Checks an HS256 token's signature with the given secret, and reports its lifetime in seconds.
function verifyToken(token: string, secret: string): { valid: boolean; lifetime: number } {
  const [header, payload, signature] = token.split(".");
  const expected = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url");
  const claims: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  if (!isTimes(claims)) {
    throw new Error("token has no iat or exp claim");
  }
  return { lifetime: claims.exp - claims.iat, valid: expected === signature };
}

// @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: Startup settings default to local values and are read from the environment
test("with no settings, the API listens on port 8200 and logs the local database address", async () => {
  // This case starts the backend with no PORT, so it uses the backend's default, 8200. The e2e stack uses
  // E2E_API_PORT, which defaults to 8210, so port 8200 is free for this case.
  const server = startServer({});
  try {
    await waitUntilListening(server, 8200);
    expect(server.output()).toContain('"database":"postgresql://localhost:5232/knowledge_base_be"');
  } finally {
    await stopServer(server);
  }
});

// @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: Startup settings default to local values and are read from the environment
test("with no secret or lifetime set, tokens use the development secret and last 900 seconds", async () => {
  const port = await freePort();
  const server = startServer(envWith({ PORT: String(port) }));
  try {
    await waitUntilListening(server, port);
    const login = await registerAndLogIn(port);

    expect(login.expiresIn).toBe(900);
    expect(verifyToken(login.accessToken, DEVELOPMENT_SECRET)).toEqual({
      lifetime: 900,
      valid: true,
    });
  } finally {
    await stopServer(server);
  }
});

// @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: Startup settings default to local values and are read from the environment
test("reads the database address, port, secret and token lifetime from the environment", async () => {
  const port = await freePort();
  const server = startServer(
    envWith({
      ACCESS_TOKEN_TTL_SECONDS: "60",
      JWT_SECRET: CUSTOM_SECRET,
      PORT: String(port),
    })
  );
  try {
    await waitUntilListening(server, port);
    expect(server.output()).toContain(`"database":"${redacted(HOST_DATABASE_URL)}"`);
    const login = await registerAndLogIn(port);

    expect(login.expiresIn).toBe(60);
    expect(verifyToken(login.accessToken, CUSTOM_SECRET)).toEqual({
      lifetime: 60,
      valid: true,
    });
  } finally {
    await stopServer(server);
  }
});

for (const [variable, value] of [
  ["PORT", "abc"],
  ["PORT", "0"],
  ["ACCESS_TOKEN_TTL_SECONDS", "0"],
  ["ACCESS_TOKEN_TTL_SECONDS", "1.5"],
]) {
  // @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: A non-integer or non-positive PORT or token lifetime stops startup with an error
  test(`stops at startup with an error when ${variable} is "${value}"`, async () => {
    const server = startServer(envWith({ [variable]: value }));
    try {
      expect(await waitForExit(server)).not.toBe(0);
      expect(server.errors()).toContain(`${variable} must be a positive integer`);
    } finally {
      await stopServer(server);
    }
  });
}

const productionCases: [string, Record<string, string>][] = [
  ["JWT_SECRET is not set", {}],
  ["JWT_SECRET is 31 characters long", { JWT_SECRET: "s".repeat(31) }],
];
for (const [label, secret] of productionCases) {
  // @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: Production refuses to start without a JWT_SECRET of at least 32 characters
  test(`stops at startup in production when ${label}`, async () => {
    const server = startServer({ NODE_ENV: "production", ...secret });
    try {
      expect(await waitForExit(server)).not.toBe(0);
      expect(server.errors()).toContain("JWT_SECRET must be at least 32 characters in production");
    } finally {
      await stopServer(server);
    }
  });
}
