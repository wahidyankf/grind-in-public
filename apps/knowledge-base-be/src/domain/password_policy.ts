import { COMMON_PASSWORDS } from "./common_passwords.js";

// NIST SP 800-63B: at least 8 characters, support at least 64.
export const MIN_LENGTH = 8;
export const MAX_LENGTH = 64;

const commonPasswords = new Set(COMMON_PASSWORDS.map((password) => password.toLowerCase()));

export function isAcceptablePassword(password: string): boolean {
  const { length } = Array.from(password, (character) => character);
  if (length < MIN_LENGTH || length > MAX_LENGTH) {
    return false;
  }
  return !commonPasswords.has(password.toLowerCase());
}
