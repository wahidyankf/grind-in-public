import { describe, expect, inject, it } from "vitest";

describe("GET /api/health", () => {
  // @scenario specs/apps/edutech/web/behaviours/home.feature: The health route answers ok
  it("answers 200 with status ok over HTTP", async () => {
    expect.hasAssertions();
    const response = await fetch(new URL("/api/health", inject("integrationBaseUrl")));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({ status: "ok" });
  });
});
