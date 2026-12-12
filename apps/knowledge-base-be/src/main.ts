import type { FastifyInstance } from "fastify";
import { Pool } from "pg";
import { createArgon2PasswordHasher } from "./adapters/outbound/argon2_passwords.js";
import { currentSeconds } from "./adapters/outbound/clock.js";
import { type PoolConstructor, createPool } from "./adapters/outbound/db.js";
import { createJoseTokenSigner } from "./adapters/outbound/jose_tokens.js";
import { createSqlAuthStore } from "./adapters/outbound/sql_store.js";
import { createZodEmailValidator } from "./adapters/outbound/zod_email.js";
import { buildApp } from "./app.js";
import type { AuthPorts, AuthStore } from "./application/ports.js";
import { type Environment, buildConfig, redactDatabaseUrl } from "./config.js";
import { runIfEntry } from "./entry.js";

// The one place adapters are built and bound to the ports.
export function createAuthPorts(
  store: AuthStore,
  jwtSecret: string,
): AuthPorts {
  return {
    store,
    passwords: createArgon2PasswordHasher(),
    tokens: createJoseTokenSigner(jwtSecret),
    emails: createZodEmailValidator(),
  };
}

export type ServerPorts = {
  poolConstructor: PoolConstructor;
  listen: (app: FastifyInstance, port: number) => Promise<void>;
  logger: boolean;
};

// Builds the app from the environment it is given, then listens on the configured port.
export async function start(
  env: Environment,
  ports: ServerPorts,
): Promise<FastifyInstance> {
  const config = buildConfig(env);
  const pool = createPool(ports.poolConstructor, config.databaseUrl);
  const app = buildApp({
    ports: createAuthPorts(createSqlAuthStore(pool), config.jwtSecret),
    settings: { accessTokenTtlSeconds: config.accessTokenTtlSeconds },
    now: currentSeconds,
    logger: ports.logger,
  });
  app.log.info(
    { database: redactDatabaseUrl(config.databaseUrl) },
    "database address set",
  );
  await ports.listen(app, config.port);
  return app;
}

// The one real listen call. It is the only code that binds a socket.
export async function listenOn(
  app: FastifyInstance,
  port: number,
): Promise<void> {
  await app.listen({ port });
}

// Starts the server only when this file is the script Node runs, for example `node dist/main.js`.
await runIfEntry(process.argv[1], import.meta.url, start, process.env, {
  poolConstructor: Pool,
  listen: listenOn,
  logger: true,
});
