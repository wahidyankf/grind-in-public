// @vitest-environment node
import { describe, expect, it } from "vitest";
import { GET as getHealth } from "./route";

describe("GET /api/health", () => {
  // @scenario specs/apps/edutech/web/behaviours/home.feature: The health route answers ok
  it("returns ok", async () => {
    expect.hasAssertions();
    const response = getHealth();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toStrictEqual({ status: "ok" });
  });
});
