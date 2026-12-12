import argon2 from "argon2";
import type { PasswordHasher } from "../../application/ports.js";

// Argon2 is the only code that knows the hashing library.
export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password);
}

export async function verifyPassword(
  hash: string,
  password: string,
): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    // A malformed stored hash counts as a failed check, not a server error.
    return false;
  }
}

export function createArgon2PasswordHasher(): PasswordHasher {
  return { hash: hashPassword, verify: verifyPassword };
}
