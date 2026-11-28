import type { FastifyInstance } from "fastify";
import { describe, expect, it } from "vitest";
import { listenOn, start } from "./main.js";
import {
  createFakePool,
  createFakePoolConstructor,
} from "../tests/doubles/fake_pool.js";

describe("start", () => {
  it("builds the app from the environment it is given and listens on its port", async () => {
    const fake = createFakePool();
    const fakeConstructor = createFakePoolConstructor(fake.pool);
    const listened: number[] = [];
    const app = await start(
      { DATABASE_URL: "postgresql://example/db", PORT: "9000" },
      {
        poolConstructor: fakeConstructor.poolConstructor,
        listen: async (_app, port) => {
          listened.push(port);
        },
        logger: false,
      },
    );
    expect(fakeConstructor.options).toEqual([
      { connectionString: "postgresql://example/db" },
    ]);
    expect(listened).toEqual([9000]);
    const response = await app.inject({ method: "GET", url: "/api/health" });
    expect(response.statusCode).toBe(200);
    await app.close();
  });

  it("stops before it opens a pool or listens when the environment is invalid", async () => {
    const fakeConstructor = createFakePoolConstructor(createFakePool().pool);
    const listened: number[] = [];
    await expect(
      start(
        { PORT: "abc" },
        {
          poolConstructor: fakeConstructor.poolConstructor,
          listen: async (_app, port) => {
            listened.push(port);
          },
          logger: false,
        },
      ),
    ).rejects.toThrow("PORT must be a positive integer");
    expect(fakeConstructor.options).toEqual([]);
    expect(listened).toEqual([]);
  });
});

describe("listenOn", () => {
  it("passes the port to Fastify's listen", async () => {
    const calls: unknown[] = [];
    const fakeApp = {
      listen: async (options: unknown) => {
        calls.push(options);
        return "http://localhost:8200";
      },
    } as unknown as FastifyInstance;
    await listenOn(fakeApp, 8200);
    expect(calls).toEqual([{ port: 8200 }]);
  });
});
