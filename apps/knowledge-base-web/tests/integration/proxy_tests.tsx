/** @vitest-environment node */
import type { AddressInfo } from "node:net";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApiProxy } from "../../src/api_proxy";
import { type Backend, startBackend } from "../support/backend";

let backend: Backend;
let web: ViteDevServer;
let webPort: number;

beforeAll(async () => {
  backend = await startBackend();
  const apiPort = Number(new URL(backend.origin).port);
  // The web server is Vite itself, with the same proxy table the project's config uses.
  web = await createServer({
    root: process.cwd(),
    configFile: false,
    logLevel: "silent",
    server: { host: "127.0.0.1", port: 0, proxy: buildApiProxy(apiPort) },
  });
  await web.listen();
  const httpServer = web.httpServer;
  if (!httpServer) {
    throw new Error("the Vite server has no HTTP server to read the port from");
  }
  webPort = (httpServer.address() as AddressInfo).port;
});

afterAll(async () => {
  await web.close();
  await backend.close();
});

describe("web origin proxy", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/proxy.feature: Requests to /api on the web origin reach the backend
  it("forwards GET /api/health from the web origin to the backend", async () => {
    const response = await fetch(`http://127.0.0.1:${webPort}/api/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
});
