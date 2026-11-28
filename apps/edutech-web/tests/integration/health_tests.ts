import { describe, expect, inject, it } from "vitest";

describe("GET /api/health", () => {
  // @scenario specs/apps/edutech/web/behaviours/home.feature: The health route answers ok
  it("answers 200 with status ok over HTTP", async () => {
    const response = await fetch(
      new URL("/api/health", inject("integrationBaseUrl")),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
});
