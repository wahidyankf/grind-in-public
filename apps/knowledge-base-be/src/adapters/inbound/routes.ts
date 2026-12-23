import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import {
  EmailTakenError,
  InvalidCredentialsError,
  InvalidEmailError,
  WeakPasswordError,
} from "../../domain/auth_errors.js";
import { type AuthSettings, login, register } from "../../application/auth.js";
import type { AuthPorts } from "../../application/ports.js";

// Every HTTP route lives in this file, with its full path, so the list is easy to scan.
// Shape checks only here; email and password rules live in the application layer.
const MAX_EMAIL_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 1024;
const STATUS = Object.freeze({
  conflict: 409,
  created: 201,
  invalidRequest: 422,
  ok: 200,
  unauthorized: 401,
});

const credentialsBody = z.object({
  email: z.string().max(MAX_EMAIL_LENGTH),
  password: z.string().max(MAX_PASSWORD_LENGTH),
});

interface RouteDeps {
  readonly ports: AuthPorts;
  readonly settings: AuthSettings;
  readonly now: () => number;
}

function sendAuthError(reply: FastifyReply, error: unknown): FastifyReply {
  if (error instanceof InvalidEmailError) {
    return reply.code(STATUS.invalidRequest).send({ message: "Invalid email" });
  }
  if (error instanceof WeakPasswordError) {
    return reply.code(STATUS.invalidRequest).send({
      message: "Password must be 8 to 64 characters and not a common password",
    });
  }
  if (error instanceof EmailTakenError) {
    return reply.code(STATUS.conflict).send({ message: "Email is already registered" });
  }
  if (error instanceof InvalidCredentialsError) {
    return reply.code(STATUS.unauthorized).send({ message: "Invalid email or password" });
  }
  throw error;
}

export function registerRoutes(app: FastifyInstance, { ports, settings, now }: RouteDeps): void {
  app.get("/api/health", async () => ({ status: "ok" }));

  app.post("/api/auth/register", async (request, reply) => {
    const body = credentialsBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(STATUS.invalidRequest).send({ message: "Invalid request body" });
    }
    try {
      const user = await register(ports, body.data.email, body.data.password);
      return await reply.code(STATUS.created).send(user);
    } catch (error) {
      return sendAuthError(reply, error);
    }
  });

  app.post("/api/auth/login", async (request, reply) => {
    const body = credentialsBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(STATUS.invalidRequest).send({ message: "Invalid request body" });
    }
    try {
      const session = await login(ports, settings, body.data.email, body.data.password, now());
      return await reply.code(STATUS.ok).send(session);
    } catch (error) {
      return sendAuthError(reply, error);
    }
  });
}
