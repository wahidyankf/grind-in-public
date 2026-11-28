// The real backend app, started on a free loopback port in its own Node process.
// It runs outside jsdom, because jose rejects the byte arrays that jsdom's realm produces as signing keys.
import { buildApp } from "../../../knowledge-base-be/src/app";
import { buildConfig } from "../../../knowledge-base-be/src/config";
import { createFakeAuthStore } from "../../../knowledge-base-be/tests/doubles/fake_store";

const app = buildApp({
  store: createFakeAuthStore(),
  config: buildConfig({ NODE_ENV: "test" }),
});
const origin = await app.listen({ port: 0, host: "127.0.0.1" });
process.stdout.write(`LISTENING ${origin}\n`);
