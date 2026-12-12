// Real adapters for the unit tests, so they run the same hashing, tokens, and email rule as production.
// Tests in application/ and adapters/inbound/ take these from here instead of importing adapters/ directly.
import { createArgon2PasswordHasher } from "../../src/adapters/outbound/argon2_passwords.js";
import { currentSeconds } from "../../src/adapters/outbound/clock.js";
import {
  createJoseTokenSigner,
  verifyAccessToken,
} from "../../src/adapters/outbound/jose_tokens.js";
import { createZodEmailValidator } from "../../src/adapters/outbound/zod_email.js";
import type { AuthPorts, AuthStore } from "../../src/application/ports.js";

export { currentSeconds, verifyAccessToken };

const passwords = createArgon2PasswordHasher();

// One hasher for every test, so the unknown-user hash is computed once, as in production.
export function createTestPorts(
  store: AuthStore,
  jwtSecret: string,
): AuthPorts {
  return {
    store,
    passwords,
    tokens: createJoseTokenSigner(jwtSecret),
    emails: createZodEmailValidator(),
  };
}
