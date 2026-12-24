import type { FastifyInstance } from "fastify";
import { jwtVerify } from "jose";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { currentSeconds } from "../../src/adapters/outbound/clock.js";
import { createSqlAuthStore } from "../../src/adapters/outbound/sql_store.js";
import { buildApp } from "../../src/app.js";
import { buildConfig } from "../../src/config.js";
import { createAuthPorts } from "../../src/main.js";
import { databaseUrl, openPool, removeAccount } from "./support.js";

const ADA_EMAIL = "ada@example.com";
const ADA_PASSWORD = "correct horse battery";
const SIXTY_FOUR_CHARACTERS = "Kd7pQ2mx".repeat(8);
const config = buildConfig({
  DATABASE_URL: databaseUrl,
  JWT_SECRET: "s".repeat(32),
});

let pool: Pool;
let app: FastifyInstance;

beforeAll(() => {
  pool = openPool();
  app = buildApp({
    now: currentSeconds,
    ports: createAuthPorts(createSqlAuthStore(pool), config.jwtSecret),
    settings: config,
  });
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

function accessTokenOf(body: unknown): string {
  if (typeof body === "object" && body !== null && "accessToken" in body && typeof body.accessToken === "string") {
    return body.accessToken;
  }
  throw new Error("the response has no access token");
}

async function post(url: string, payload: object): Promise<Awaited<ReturnType<typeof app.inject>>> {
  return app.inject({ method: "POST", payload, url });
}

// Registers through the API, so the scenario uses the real store and the real routes.
async function registerAccount(email: string, password: string): Promise<{ id: string; email: string }> {
  const response = await post("/api/auth/register", { email, password });
  expect(response.statusCode).toBe(201);
  return response.json();
}

describe("API against Postgres", () => {
  // @scenario specs/apps/knowledge-base/be/behaviours/health.feature: Health check answers ok
  it("answers ok on the health route", async () => {
    expect.hasAssertions();
    const response = await app.inject({ method: "GET", url: "/api/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toStrictEqual({ status: "ok" });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering a new user returns 201 with the user
  it("stores the normalized email and returns 201 with the user", async () => {
    expect.hasAssertions();
    await removeAccount(pool, ADA_EMAIL);
    const response = await post("/api/auth/register", {
      email: "  Ada@Example.COM ",
      password: ADA_PASSWORD,
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toStrictEqual({
      email: ADA_EMAIL,
      id: expect.any(String),
    });
    const stored = await pool.query("select id from users where email = $1", [ADA_EMAIL]);
    expect(stored.rowCount).toBe(1);
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering a taken email returns 409
  it("returns 409 when the email is already stored", async () => {
    expect.hasAssertions();
    await removeAccount(pool, ADA_EMAIL);
    await registerAccount(ADA_EMAIL, ADA_PASSWORD);
    const response = await post("/api/auth/register", {
      email: "ADA@example.com",
      password: "another long passphrase",
    });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toStrictEqual({ message: "Email is already registered" });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering with a weak password returns 422
  it.each([
    ["7 characters", "abcdefg"],
    ["65 characters", "a".repeat(65)],
    ["a common password", "PASSWORD"],
  ])("returns 422 for a weak password of %s", async (_label, password) => {
    expect.hasAssertions();
    await removeAccount(pool, ADA_EMAIL);
    const response = await post("/api/auth/register", {
      email: ADA_EMAIL,
      password,
    });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toStrictEqual({
      message: "Password must be 8 to 64 characters and not a common password",
    });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering with a malformed email returns 422
  it("returns 422 for a malformed email", async () => {
    expect.hasAssertions();
    const response = await post("/api/auth/register", {
      email: "not-an-email",
      password: ADA_PASSWORD,
    });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toStrictEqual({ message: "Invalid email" });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering with a body that misses fields returns 422
  it("returns 422 when the body has no password", async () => {
    expect.hasAssertions();
    const response = await post("/api/auth/register", { email: ADA_EMAIL });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toStrictEqual({ message: "Invalid request body" });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: A password of exactly 8 or 64 characters is accepted
  it.each([
    ["8", "Kd7pQ2mx"],
    ["64", SIXTY_FOUR_CHARACTERS],
  ])("accepts a password of %s characters", async (_length, password) => {
    expect.hasAssertions();
    await removeAccount(pool, ADA_EMAIL);
    const response = await post("/api/auth/register", {
      email: ADA_EMAIL,
      password,
    });
    expect(response.statusCode).toBe(201);
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/login.feature: Logging in returns a bearer token, its lifetime and the user
  it("returns a bearer token that the signing secret verifies, with its lifetime and the user", async () => {
    expect.hasAssertions();
    await removeAccount(pool, ADA_EMAIL);
    const user = await registerAccount(ADA_EMAIL, ADA_PASSWORD);
    const response = await post("/api/auth/login", {
      email: ADA_EMAIL,
      password: ADA_PASSWORD,
    });
    expect(response.statusCode).toBe(200);
    const body: unknown = response.json();
    expect(body).toMatchObject({ expiresIn: 900, tokenType: "bearer", user });
    const { payload } = await jwtVerify(accessTokenOf(body), new TextEncoder().encode(config.jwtSecret));
    expect(payload.sub).toBe(user.id);
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/login.feature: Every login failure returns the same 401
  it.each([
    ["a wrong password", ADA_EMAIL, "wrong password here"],
    ["an unknown email", "nobody@example.com", ADA_PASSWORD],
  ])("returns the same 401 for %s", async (_label, email, password) => {
    expect.hasAssertions();
    await removeAccount(pool, ADA_EMAIL);
    await registerAccount(ADA_EMAIL, ADA_PASSWORD);
    const response = await post("/api/auth/login", { email, password });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toStrictEqual({ message: "Invalid email or password" });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/login.feature: Logging in with a body that misses fields returns 422
  it("returns 422 when the login body has no password", async () => {
    expect.hasAssertions();
    const response = await post("/api/auth/login", { email: ADA_EMAIL });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toStrictEqual({ message: "Invalid request body" });
  });
});
