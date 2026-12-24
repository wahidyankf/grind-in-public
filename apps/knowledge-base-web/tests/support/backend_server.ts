// The real backend app, started on a free loopback port in its own Node process.
// It runs outside jsdom, because jose rejects the byte arrays that jsdom's realm produces as signing keys.
import { buildApp } from "../../../knowledge-base-be/src/app";
import { buildConfig } from "../../../knowledge-base-be/src/config";
import { createFakeAuthStore } from "../../../knowledge-base-be/tests/doubles/fake_store";
import { createTestPorts, currentSeconds } from "../../../knowledge-base-be/tests/doubles/ports";

// Real adapters for hashing, tokens, and email, over the in-memory store, as the backend's own tests do.
async function startBackend(): Promise<string> {
  const config = buildConfig({ NODE_ENV: "test" });
  const app = buildApp({
    now: currentSeconds,
    ports: createTestPorts(createFakeAuthStore(), config.jwtSecret),
    settings: config,
  });
  const origin = await app.listen({ host: "127.0.0.1", port: 0 });
  process.stdout.write(`LISTENING ${origin}\n`);
  return origin;
}

// The entry process starts the server when it loads; the declaration keeps that start a declaration, not a bare call.
export const listening = await startBackend();
