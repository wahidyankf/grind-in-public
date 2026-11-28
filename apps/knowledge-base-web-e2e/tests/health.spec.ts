import { expect, test } from "@playwright/test";

// @scenario specs/apps/knowledge-base/web/behaviours/proxy.feature: Requests to /api on the web origin reach the backend
test("health check answers through the web proxy", async ({ request }) => {
  const response = await request.get("/api/health");

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
