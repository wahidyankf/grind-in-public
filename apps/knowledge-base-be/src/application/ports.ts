import type { NewUser, PublicUser, StoredUser } from "../domain/auth_model.js";

// Each port is one outbound concern the use cases need. Adapters in adapters/outbound implement them.
export interface AuthStore {
  // Returns null when the email is already registered.
  readonly createUser: (user: NewUser) => Promise<PublicUser | null>;
  readonly findUserByEmail: (email: string) => Promise<StoredUser | null>;
}

export interface PasswordHasher {
  readonly hash: (password: string) => Promise<string>;
  readonly verify: (hash: string, password: string) => Promise<boolean>;
}

export interface TokenSigner {
  // Signs an access token that expires ttlSeconds after issuedAtSeconds.
  readonly sign: (userId: string, ttlSeconds: number, issuedAtSeconds: number) => Promise<string>;
}

export interface EmailValidator {
  readonly isValid: (email: string) => boolean;
}

export interface AuthPorts {
  readonly store: AuthStore;
  readonly passwords: PasswordHasher;
  readonly tokens: TokenSigner;
  readonly emails: EmailValidator;
}
