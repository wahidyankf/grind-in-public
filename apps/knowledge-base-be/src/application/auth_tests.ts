import { describe, expect, it } from "vitest";
import {
  EmailTakenError,
  InvalidCredentialsError,
  InvalidEmailError,
  WeakPasswordError,
} from "../domain/auth_errors.js";
import { createFakeAuthStore } from "../../tests/doubles/fake_store.js";
import { createTestPorts, verifyAccessToken } from "../../tests/doubles/ports.js";
import { login, register } from "./auth.js";
import type { AuthPorts, AuthStore } from "./ports.js";

const config = { accessTokenTtlSeconds: 900, jwtSecret: "s".repeat(32) };
const NOW = 1_800_000_000;
const fixedId = (): string => "user-1";
const portsFor = (store: AuthStore): AuthPorts => createTestPorts(store, config.jwtSecret);

describe("register", () => {
  it("stores the user with a normalized email", async () => {
    expect.hasAssertions();
    const store = createFakeAuthStore(fixedId);
    const user = await register(portsFor(store), "  User@Example.COM ", "correct horse");
    expect(user).toStrictEqual({ email: "user@example.com", id: "user-1" });
  });

  it("rejects an email that is already registered", async () => {
    expect.hasAssertions();
    const store = createFakeAuthStore(fixedId);
    await register(portsFor(store), "user@example.com", "correct horse");
    await expect(register(portsFor(store), "USER@example.com", "another horse")).rejects.toThrow(EmailTakenError);
  });

  it("rejects an invalid email", async () => {
    expect.hasAssertions();
    await expect(register(portsFor(createFakeAuthStore(fixedId)), "not-an-email", "correct horse")).rejects.toThrow(
      InvalidEmailError
    );
  });

  it("rejects a weak password", async () => {
    expect.hasAssertions();
    await expect(register(portsFor(createFakeAuthStore(fixedId)), "user@example.com", "password")).rejects.toThrow(
      WeakPasswordError
    );
  });
});

describe("login", () => {
  it("returns a bearer token for the right password", async () => {
    expect.hasAssertions();
    const store = createFakeAuthStore(fixedId);
    const registered = await register(portsFor(store), "user@example.com", "correct horse");
    const session = await login(portsFor(store), config, "user@example.com", "correct horse", NOW);
    expect(session.tokenType).toBe("bearer");
    expect(session.expiresIn).toBe(900);
    expect(session.user).toStrictEqual(registered);
    await expect(verifyAccessToken(session.accessToken, config.jwtSecret, NOW)).resolves.toBe(registered.id);
  });

  it("rejects a wrong password", async () => {
    expect.hasAssertions();
    const store = createFakeAuthStore(fixedId);
    await register(portsFor(store), "user@example.com", "correct horse");
    await expect(login(portsFor(store), config, "user@example.com", "wrong horse", NOW)).rejects.toThrow(
      InvalidCredentialsError
    );
  });

  it.each(["nobody@example.com", "someone@example.com"])(
    "rejects the unknown email %s with the same error as a wrong password",
    async (email) => {
      expect.hasAssertions();
      await expect(login(portsFor(createFakeAuthStore(fixedId)), config, email, "correct horse", NOW)).rejects.toThrow(
        InvalidCredentialsError
      );
    }
  );
});
