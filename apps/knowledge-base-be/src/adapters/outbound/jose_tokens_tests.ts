import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { signAccessToken, verifyAccessToken } from "./jose_tokens.js";

const SECRET = "s".repeat(32);
const ISSUED_AT = 1_800_000_000;

const signWithSubject = async (sub: unknown): Promise<string> => {
  const payload: Record<string, unknown> = { sub };
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(ISSUED_AT)
    .setExpirationTime(ISSUED_AT + 900)
    .sign(new TextEncoder().encode(SECRET));
};

describe("access tokens", () => {
  it("verifies a token signed with the same secret before it expires", async () => {
    expect.hasAssertions();
    const token = await signAccessToken("user-1", SECRET, 900, ISSUED_AT);
    await expect(verifyAccessToken(token, SECRET, ISSUED_AT + 899)).resolves.toBe("user-1");
  });

  it("rejects a token signed with another secret", async () => {
    expect.hasAssertions();
    const token = await signAccessToken("user-1", SECRET, 900, ISSUED_AT);
    await expect(verifyAccessToken(token, "x".repeat(32), ISSUED_AT)).rejects.toThrow("signature verification failed");
  });

  it("rejects a token once its lifetime has passed", async () => {
    expect.hasAssertions();
    const token = await signAccessToken("user-1", SECRET, 900, ISSUED_AT);
    await expect(verifyAccessToken(token, SECRET, ISSUED_AT + 900)).rejects.toThrow(
      '"exp" claim timestamp check failed'
    );
  });

  it("rejects a valid token that has no subject", async () => {
    expect.hasAssertions();
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt(ISSUED_AT)
      .setExpirationTime(ISSUED_AT + 900)
      .sign(new TextEncoder().encode(SECRET));
    await expect(verifyAccessToken(token, SECRET, ISSUED_AT)).rejects.toThrow("Token has no subject");
  });

  it("rejects a valid token whose subject is null", async () => {
    expect.hasAssertions();
    const token = await signWithSubject(null);
    await expect(verifyAccessToken(token, SECRET, ISSUED_AT)).rejects.toThrow("Token has no subject");
  });

  it("rejects a valid token whose subject is a number", async () => {
    expect.hasAssertions();
    const token = await signWithSubject(0);
    await expect(verifyAccessToken(token, SECRET, ISSUED_AT)).rejects.toThrow("Token has no subject");
  });
});
