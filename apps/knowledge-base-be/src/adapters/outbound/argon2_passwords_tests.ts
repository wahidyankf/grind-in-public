import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./argon2_passwords.js";

describe("hashPassword and verifyPassword", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    expect.hasAssertions();
    const hash = await hashPassword("correct horse");
    await expect(verifyPassword(hash, "correct horse")).resolves.toBe(true);
    await expect(verifyPassword(hash, "wrong horse")).resolves.toBe(false);
  });

  it("treats a malformed hash as a failed check", async () => {
    expect.hasAssertions();
    await expect(verifyPassword("not-a-hash", "correct horse")).resolves.toBe(false);
  });
});
