import Fastify, { type FastifyInstance } from "fastify";
import { registerRoutes } from "./adapters/inbound/routes.js";
import type { AuthSettings } from "./application/auth.js";
import type { AuthPorts } from "./application/ports.js";

export type AppDeps = {
  ports: AuthPorts;
  settings: AuthSettings;
  now: () => number;
  logger?: boolean;
};

// Builds the app without listening, so tests can call it with app.inject. The caller passes in the adapters.
export function buildApp({
  ports,
  settings,
  now,
  logger = false,
}: AppDeps): FastifyInstance {
  const app = Fastify({ logger });
  registerRoutes(app, { ports, settings, now });
  return app;
}
