// The real backend app, started on a free loopback port in its own Node process.
// It runs outside jsdom, because jose rejects the byte arrays that jsdom's realm produces as signing keys.
import { randomUUID } from "node:crypto";
import { buildApp } from "../../../knowledge-base-be/src/app";
import { buildConfig } from "../../../knowledge-base-be/src/config";
import { createFakeAuthStore } from "../../../knowledge-base-be/tests/doubles/fake_store";
import {
  createTestPorts,
  currentSeconds,
} from "../../../knowledge-base-be/tests/doubles/ports";

// Real adapters for hashing, tokens, and email, over the in-memory store, as the backend's own tests do.
const config = buildConfig({ NODE_ENV: "test" });
const app = buildApp({
  ports: createTestPorts(
    createFakeAuthStore(() => randomUUID()),
    config.jwtSecret,
  ),
  settings: config,
  now: currentSeconds,
});
const origin = await app.listen({ port: 0, host: "127.0.0.1" });
process.stdout.write(`LISTENING ${origin}\n`);
