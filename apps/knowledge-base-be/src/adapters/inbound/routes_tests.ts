import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { createFakeAuthStore } from "../../../tests/doubles/fake_store.js";
import { createTestPorts, currentSeconds } from "../../../tests/doubles/ports.js";

const config = {
  accessTokenTtlSeconds: 900,
  databaseUrl: "postgresql://unused",
  jwtSecret: "s".repeat(32),
  port: 8200,
};
const ADA = { email: "ada@example.com", password: "correct horse battery" };
const SIXTY_FOUR_CHARACTERS = "Kd7pQ2mx".repeat(8);

let app: FastifyInstance;

beforeEach(() => {
  app = buildApp({
    now: currentSeconds,
    ports: createTestPorts(
      createFakeAuthStore(() => "user-1"),
      config.jwtSecret
    ),
    settings: config,
  });
});

afterEach(async () => {
  await app.close();
});

async function post(url: string, payload: object): Promise<Awaited<ReturnType<typeof app.inject>>> {
  return app.inject({ method: "POST", payload, url });
}

describe("GET /api/health", () => {
  // @scenario specs/apps/knowledge-base/be/behaviours/health.feature: Health check answers ok
  it("returns ok", async () => {
    expect.hasAssertions();
    const response = await app.inject({ method: "GET", url: "/api/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toStrictEqual({ status: "ok" });
  });
});

describe("POST /api/auth/register", () => {
  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering a new user returns 201 with the user
  it("returns 201 with the new user", async () => {
    expect.hasAssertions();
    const response = await post("/api/auth/register", {
      email: "  Ada@Example.COM ",
      password: ADA.password,
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toStrictEqual({ email: "ada@example.com", id: "user-1" });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering a taken email returns 409
  it("returns 409 with the taken-email message", async () => {
    expect.hasAssertions();
    await post("/api/auth/register", ADA);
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
    const response = await post("/api/auth/register", {
      email: ADA.email,
      password,
    });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toStrictEqual({
      message: "Password must be 8 to 64 characters and not a common password",
    });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering with a malformed email returns 422
  it("returns 422 with the invalid-email message", async () => {
    expect.hasAssertions();
    const response = await post("/api/auth/register", {
      email: "not-an-email",
      password: ADA.password,
    });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toStrictEqual({ message: "Invalid email" });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering with a body that misses fields returns 422
  it("returns 422 when the body has no password", async () => {
    expect.hasAssertions();
    const response = await post("/api/auth/register", { email: ADA.email });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toStrictEqual({ message: "Invalid request body" });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: A password of exactly 8 or 64 characters is accepted
  it.each([
    ["8", "Kd7pQ2mx"],
    ["64", SIXTY_FOUR_CHARACTERS],
  ])("accepts a password of %s characters", async (_length, password) => {
    expect.hasAssertions();
    const response = await post("/api/auth/register", {
      email: ADA.email,
      password,
    });
    expect(response.statusCode).toBe(201);
  });

  it("returns 500 when the store fails", async () => {
    expect.hasAssertions();
    const failing = buildApp({
      now: currentSeconds,
      ports: createTestPorts(
        {
          createUser: async () => {
            throw new Error("database is down");
          },
          findUserByEmail: async () => null,
        },
        config.jwtSecret
      ),
      settings: config,
    });
    const response = await failing.inject({
      method: "POST",
      payload: ADA,
      url: "/api/auth/register",
    });
    expect(response.statusCode).toBe(500);
    await failing.close();
  });
});

describe("POST /api/auth/login", () => {
  // @scenario specs/apps/knowledge-base/be/behaviours/login.feature: Logging in returns a bearer token, its lifetime and the user
  it("returns 200 with a bearer token, its lifetime and the user", async () => {
    expect.hasAssertions();
    await post("/api/auth/register", ADA);
    const response = await post("/api/auth/login", ADA);
    expect(response.statusCode).toBe(200);
    const body: unknown = response.json();
    expect(body).toMatchObject({
      accessToken: expect.any(String),
      expiresIn: 900,
      tokenType: "bearer",
      user: { email: ADA.email, id: "user-1" },
    });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/login.feature: Every login failure returns the same 401
  it.each([
    ["a wrong password", ADA.email, "wrong password here"],
    ["an unknown email", "nobody@example.com", ADA.password],
  ])("returns the same 401 for %s", async (_label, email, password) => {
    expect.hasAssertions();
    await post("/api/auth/register", ADA);
    const response = await post("/api/auth/login", { email, password });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toStrictEqual({ message: "Invalid email or password" });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/login.feature: Logging in with a body that misses fields returns 422
  it("returns 422 when the body has no password", async () => {
    expect.hasAssertions();
    const response = await post("/api/auth/login", { email: ADA.email });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toStrictEqual({ message: "Invalid request body" });
  });
});
