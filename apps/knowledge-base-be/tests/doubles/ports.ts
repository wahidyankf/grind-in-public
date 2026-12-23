// Real adapters for the unit tests, so they run the same hashing, tokens, and email rule as production.
// Tests in application/ and adapters/inbound/ take these from here instead of importing adapters/ directly.
import { createArgon2PasswordHasher } from "../../src/adapters/outbound/argon2_passwords.js";
import { createJoseTokenSigner } from "../../src/adapters/outbound/jose_tokens.js";
import { createZodEmailValidator } from "../../src/adapters/outbound/zod_email.js";
import type { AuthPorts, AuthStore } from "../../src/application/ports.js";

export { currentSeconds } from "../../src/adapters/outbound/clock.js";
export { verifyAccessToken } from "../../src/adapters/outbound/jose_tokens.js";

const passwords = createArgon2PasswordHasher();

// One hasher for every test, so the unknown-user hash is computed once, as in production.
export function createTestPorts(store: AuthStore, jwtSecret: string): AuthPorts {
  return {
    emails: createZodEmailValidator(),
    passwords,
    store,
    tokens: createJoseTokenSigner(jwtSecret),
  };
}
