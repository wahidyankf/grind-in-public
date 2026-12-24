import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "./validation";

function firstMessage(result: { success: boolean; error?: { issues: { message: string }[] } }): string {
  if (result.success || !result.error) {
    throw new Error("expected the input to be rejected");
  }
  return result.error.issues[0].message;
}

describe("registerSchema", () => {
  it("accepts an email and a password of 8 to 64 characters", () => {
    expect.hasAssertions();
    expect(
      registerSchema.safeParse({
        email: "ada@example.com",
        password: "a".repeat(8),
      }).success
    ).toBe(true);
    expect(
      registerSchema.safeParse({
        email: "ada@example.com",
        password: "a".repeat(64),
      }).success
    ).toBe(true);
  });

  it("rejects a malformed email", () => {
    expect.hasAssertions();
    expect(
      firstMessage(
        registerSchema.safeParse({
          email: "not-an-email",
          password: "a".repeat(8),
        })
      )
    ).toBe("Enter a valid email");
  });

  it("rejects a password shorter than 8 characters", () => {
    expect.hasAssertions();
    expect(
      firstMessage(
        registerSchema.safeParse({
          email: "ada@example.com",
          password: "abcdefg",
        })
      )
    ).toBe("Password must be at least 8 characters");
  });

  it("rejects a password longer than 64 characters", () => {
    expect.hasAssertions();
    expect(
      firstMessage(
        registerSchema.safeParse({
          email: "ada@example.com",
          password: "a".repeat(65),
        })
      )
    ).toBe("Password must be at most 64 characters");
  });
});

describe("loginSchema", () => {
  it("rejects an empty password", () => {
    expect.hasAssertions();
    expect(firstMessage(loginSchema.safeParse({ email: "ada@example.com", password: "" }))).toBe("Enter your password");
  });

  it("rejects a malformed email", () => {
    expect.hasAssertions();
    expect(firstMessage(loginSchema.safeParse({ email: "nope", password: "x" }))).toBe("Enter a valid email");
  });
});
