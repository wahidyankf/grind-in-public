import {
  EmailTakenError,
  InvalidCredentialsError,
  InvalidEmailError,
  WeakPasswordError,
} from "../domain/auth_errors.js";
import type { PublicUser } from "../domain/auth_model.js";
import { isAcceptablePassword } from "../domain/password_policy.js";
import type { AuthPorts, PasswordHasher } from "./ports.js";

export interface AuthSettings {
  readonly accessTokenTtlSeconds: number;
}

export interface LoginResult {
  readonly accessToken: string;
  readonly tokenType: "bearer";
  readonly expiresIn: number;
  readonly user: PublicUser;
}

function normalizeEmail(rawEmail: string, ports: AuthPorts): string {
  const email = rawEmail.trim().toLowerCase();
  if (!ports.emails.isValid(email)) {
    throw new InvalidEmailError("Invalid email");
  }
  return email;
}

export async function register(ports: AuthPorts, rawEmail: string, password: string): Promise<PublicUser> {
  const email = normalizeEmail(rawEmail, ports);
  if (!isAcceptablePassword(password)) {
    throw new WeakPasswordError("Weak password");
  }
  const user = await ports.store.createUser({
    email,
    passwordHash: await ports.passwords.hash(password),
  });
  if (!user) {
    throw new EmailTakenError("Email is already registered");
  }
  return user;
}

// Checked when the email is unknown, so login takes about as long either way.
// Cached per hasher, as the module-level cache was before the port existed.
const unknownUserHashes = new WeakMap<PasswordHasher, Promise<string>>();
async function getUnknownUserHash(passwords: PasswordHasher): Promise<string> {
  let hash = unknownUserHashes.get(passwords);
  if (hash === undefined) {
    hash = passwords.hash("unknown-user-timing-filler");
    unknownUserHashes.set(passwords, hash);
  }
  return hash;
}

export async function login(
  ports: AuthPorts,
  settings: AuthSettings,
  rawEmail: string,
  password: string,
  nowSeconds: number
): Promise<LoginResult> {
  const email = rawEmail.trim().toLowerCase();
  const user = await ports.store.findUserByEmail(email);
  const hash = user?.passwordHash ?? (await getUnknownUserHash(ports.passwords));
  const passwordMatches = await ports.passwords.verify(hash, password);
  if (!user || !passwordMatches) {
    throw new InvalidCredentialsError("Invalid email or password");
  }
  const accessToken = await ports.tokens.sign(user.id, settings.accessTokenTtlSeconds, nowSeconds);
  return {
    accessToken,
    expiresIn: settings.accessTokenTtlSeconds,
    tokenType: "bearer",
    user: { email: user.email, id: user.id },
  };
}
