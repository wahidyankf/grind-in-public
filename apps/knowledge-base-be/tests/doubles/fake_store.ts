import { randomUUID } from "node:crypto";
import type { AuthStore } from "../../src/application/ports.js";
import type { StoredUser } from "../../src/domain/auth_model.js";

// In-memory store for unit tests. It keeps no data between runs. Unit tests pass newId so ids are fixed.
export function createFakeAuthStore(
  newId: () => string = randomUUID,
): AuthStore {
  const usersByEmail = new Map<string, StoredUser>();
  return {
    async createUser({ email, passwordHash }) {
      if (usersByEmail.has(email)) {
        return null;
      }
      const user: StoredUser = { id: newId(), email, passwordHash };
      usersByEmail.set(email, user);
      return { id: user.id, email: user.email };
    },
    async findUserByEmail(email) {
      return usersByEmail.get(email) ?? null;
    },
  };
}
