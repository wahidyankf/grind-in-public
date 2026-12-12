import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./argon2_passwords.js";

describe("hashPassword and verifyPassword", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("correct horse");
    expect(await verifyPassword(hash, "correct horse")).toBe(true);
    expect(await verifyPassword(hash, "wrong horse")).toBe(false);
  });

  it("treats a malformed hash as a failed check", async () => {
    expect(await verifyPassword("not-a-hash", "correct horse")).toBe(false);
  });
});
