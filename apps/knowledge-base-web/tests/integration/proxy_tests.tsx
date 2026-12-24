// @vitest-environment node
import { type ViteDevServer, createServer } from "vite";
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
    configFile: false,
    logLevel: "silent",
    root: process.cwd(),
    server: { host: "127.0.0.1", port: 0, proxy: buildApiProxy(apiPort) },
  });
  await web.listen();
  const { httpServer } = web;
  if (!httpServer) {
    throw new Error("the Vite server has no HTTP server to read the port from");
  }
  const address = httpServer.address();
  if (address === null || typeof address === "string") {
    throw new Error("the Vite server has no TCP address to read the port from");
  }
  webPort = address.port;
});

afterAll(async () => {
  await web.close();
  await backend.close();
});

describe("web origin proxy", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/proxy.feature: Requests to /api on the web origin reach the backend
  it("forwards GET /api/health from the web origin to the backend", async () => {
    expect.hasAssertions();
    const response = await fetch(`http://127.0.0.1:${webPort}/api/health`);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({ status: "ok" });
  });
});
