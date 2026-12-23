export interface Config {
  readonly databaseUrl: string;
  readonly jwtSecret: string;
  readonly accessTokenTtlSeconds: number;
  readonly port: number;
}

export type Environment = Record<string, string | undefined>;

// Matches the defaults in compose.knowledge-base.yaml, so db:up works without setup.
export const DEFAULT_DATABASE_URL = "postgresql://knowledge_base_be:knowledge_base_be@localhost:5232/knowledge_base_be";

// Development only. Production must set JWT_SECRET.
export const DEVELOPMENT_JWT_SECRET = "development-only-secret-do-not-use-in-production";
const MIN_PRODUCTION_SECRET_LENGTH = 32;
const DEFAULT_ACCESS_TOKEN_TTL_SECONDS = 900;
const DEFAULT_PORT = 8200;

function parsePositiveInteger(name: string, value: string | undefined, fallback: number): number {
  if (value === undefined) {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return parsed;
}

// Reads settings from the environment it is given, so no code reads process.env at import time.
export function buildConfig(env: Readonly<Environment>): Config {
  const { NODE_ENV, JWT_SECRET, DATABASE_URL, ACCESS_TOKEN_TTL_SECONDS, PORT } = env;
  const isProduction = NODE_ENV === "production";
  const jwtSecret = JWT_SECRET ?? (isProduction ? "" : DEVELOPMENT_JWT_SECRET);
  // Fail at startup, not on the first login, when production has a weak secret.
  if (isProduction && jwtSecret.length < MIN_PRODUCTION_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET must be at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production`);
  }
  return {
    accessTokenTtlSeconds: parsePositiveInteger(
      "ACCESS_TOKEN_TTL_SECONDS",
      ACCESS_TOKEN_TTL_SECONDS,
      DEFAULT_ACCESS_TOKEN_TTL_SECONDS
    ),
    databaseUrl: DATABASE_URL ?? DEFAULT_DATABASE_URL,
    jwtSecret,
    port: parsePositiveInteger("PORT", PORT, DEFAULT_PORT),
  };
}

// Returns the database address without its user name and password, so startup can log it safely.
export function redactDatabaseUrl(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.username = "";
  url.password = "";
  return url.toString();
}
