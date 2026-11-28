import type { FastifyInstance } from "fastify";
import { Pool } from "pg";
import { buildApp } from "./app.js";
import { type Environment, buildConfig, redactDatabaseUrl } from "./config.js";
import { type PoolConstructor, createPool } from "./db.js";
import { runIfEntry } from "./entry.js";
import { createSqlAuthStore } from "./sql_store.js";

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
    store: createSqlAuthStore(pool),
    config,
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
