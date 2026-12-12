import { describe, expect, it } from "vitest";
import { isAcceptablePassword } from "./password_policy.js";

describe("isAcceptablePassword", () => {
  it("accepts a normal passphrase", () => {
    expect(isAcceptablePassword("correct horse")).toBe(true);
  });

  it("rejects passwords shorter than 8 characters", () => {
    expect(isAcceptablePassword("short1")).toBe(false);
  });

  it("rejects passwords longer than 64 characters", () => {
    expect(isAcceptablePassword("a".repeat(65))).toBe(false);
  });

  it("rejects common passwords in any letter case", () => {
    expect(isAcceptablePassword("password")).toBe(false);
    expect(isAcceptablePassword("PASSWORD")).toBe(false);
  });
});
