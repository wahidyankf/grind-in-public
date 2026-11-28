import { describe, expect, it } from "vitest";
import {
  EmailTakenError,
  InvalidCredentialsError,
  InvalidEmailError,
  WeakPasswordError,
  login,
  register,
} from "./auth.js";
import { createFakeAuthStore } from "../tests/doubles/fake_store.js";
import { verifyAccessToken } from "./tokens.js";

const config = { jwtSecret: "s".repeat(32), accessTokenTtlSeconds: 900 };
const NOW = 1_800_000_000;
const fixedId = () => "user-1";

describe("register", () => {
  it("stores the user with a normalized email", async () => {
    const store = createFakeAuthStore(fixedId);
    const user = await register(store, "  User@Example.COM ", "correct horse");
    expect(user).toEqual({ id: "user-1", email: "user@example.com" });
  });

  it("rejects an email that is already registered", async () => {
    const store = createFakeAuthStore(fixedId);
    await register(store, "user@example.com", "correct horse");
    await expect(
      register(store, "USER@example.com", "another horse"),
    ).rejects.toThrow(EmailTakenError);
  });

  it("rejects an invalid email", async () => {
    await expect(
      register(createFakeAuthStore(fixedId), "not-an-email", "correct horse"),
    ).rejects.toThrow(InvalidEmailError);
  });

  it("rejects a weak password", async () => {
    await expect(
      register(createFakeAuthStore(fixedId), "user@example.com", "password"),
    ).rejects.toThrow(WeakPasswordError);
  });
});

describe("login", () => {
  it("returns a bearer token for the right password", async () => {
    const store = createFakeAuthStore(fixedId);
    const registered = await register(
      store,
      "user@example.com",
      "correct horse",
    );
    const session = await login(
      store,
      config,
      "user@example.com",
      "correct horse",
      NOW,
    );
    expect(session.tokenType).toBe("bearer");
    expect(session.expiresIn).toBe(900);
    expect(session.user).toEqual(registered);
    expect(
      await verifyAccessToken(session.accessToken, config.jwtSecret, NOW),
    ).toBe(registered.id);
  });

  it("rejects a wrong password", async () => {
    const store = createFakeAuthStore(fixedId);
    await register(store, "user@example.com", "correct horse");
    await expect(
      login(store, config, "user@example.com", "wrong horse", NOW),
    ).rejects.toThrow(InvalidCredentialsError);
  });

  it.each(["nobody@example.com", "someone@example.com"])(
    "rejects the unknown email %s with the same error as a wrong password",
    async (email) => {
      await expect(
        login(
          createFakeAuthStore(fixedId),
          config,
          email,
          "correct horse",
          NOW,
        ),
      ).rejects.toThrow(InvalidCredentialsError);
    },
  );
});
