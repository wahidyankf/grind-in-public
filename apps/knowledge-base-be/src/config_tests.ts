import { describe, expect, it } from "vitest";
import { DEFAULT_DATABASE_URL, DEVELOPMENT_JWT_SECRET, buildConfig, redactDatabaseUrl } from "./config.js";

const LONG_SECRET = "s".repeat(32);

describe("buildConfig", () => {
  // @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: Startup settings default to local values and are read from the environment
  it("uses local defaults when no env is set", () => {
    expect.hasAssertions();
    expect(buildConfig({})).toStrictEqual({
      accessTokenTtlSeconds: 900,
      databaseUrl: DEFAULT_DATABASE_URL,
      jwtSecret: DEVELOPMENT_JWT_SECRET,
      port: 8200,
    });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: Startup settings default to local values and are read from the environment
  it("reads values from env", () => {
    expect.hasAssertions();
    expect(
      buildConfig({
        ACCESS_TOKEN_TTL_SECONDS: "60",
        DATABASE_URL: "postgresql://example/db",
        JWT_SECRET: LONG_SECRET,
        PORT: "9000",
      })
    ).toStrictEqual({
      accessTokenTtlSeconds: 60,
      databaseUrl: "postgresql://example/db",
      jwtSecret: LONG_SECRET,
      port: 9000,
    });
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: A non-integer or non-positive PORT or token lifetime stops startup with an error
  it.each([
    ["PORT", "abc"],
    ["PORT", "0"],
    ["ACCESS_TOKEN_TTL_SECONDS", "0"],
    ["ACCESS_TOKEN_TTL_SECONDS", "1.5"],
  ])("rejects %s set to %s", (variable, value) => {
    expect.hasAssertions();
    expect(() => buildConfig({ [variable]: value })).toThrow(`${variable} must be a positive integer`);
  });

  // @scenario specs/apps/knowledge-base/be/behaviours/configuration.feature: Production refuses to start without a JWT_SECRET of at least 32 characters
  it.each([
    ["JWT_SECRET is not set", undefined],
    ["JWT_SECRET is 31 characters long", "s".repeat(31)],
  ])("refuses production when %s", (_label, secret) => {
    expect.hasAssertions();
    expect(() => buildConfig({ JWT_SECRET: secret, NODE_ENV: "production" })).toThrow(
      "JWT_SECRET must be at least 32 characters in production"
    );
  });

  it("accepts a production secret of 32 characters", () => {
    expect.hasAssertions();
    expect(buildConfig({ JWT_SECRET: LONG_SECRET, NODE_ENV: "production" }).jwtSecret).toBe(LONG_SECRET);
  });
});

describe("redactDatabaseUrl", () => {
  it("removes the user name and password", () => {
    expect.hasAssertions();
    expect(redactDatabaseUrl(DEFAULT_DATABASE_URL)).toBe("postgresql://localhost:5232/knowledge_base_be");
  });
});
