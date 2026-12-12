import type { NewUser, PublicUser, StoredUser } from "../domain/auth_model.js";

// Each port is one outbound concern the use cases need. Adapters in adapters/outbound implement them.
export interface AuthStore {
  // Returns null when the email is already registered.
  createUser(user: NewUser): Promise<PublicUser | null>;
  findUserByEmail(email: string): Promise<StoredUser | null>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(hash: string, password: string): Promise<boolean>;
}

export interface TokenSigner {
  // Signs an access token that expires ttlSeconds after issuedAtSeconds.
  sign(
    userId: string,
    ttlSeconds: number,
    issuedAtSeconds: number,
  ): Promise<string>;
}

export interface EmailValidator {
  isValid(email: string): boolean;
}

export type AuthPorts = {
  store: AuthStore;
  passwords: PasswordHasher;
  tokens: TokenSigner;
  emails: EmailValidator;
};
