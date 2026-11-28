import { expect, test } from "@playwright/test";
import { API_ORIGIN } from "./support/ports";

// The backend port is called directly here. The web origin's proxy is covered by health.spec.ts.
// @scenario specs/apps/knowledge-base/be/behaviours/health.feature: Health check answers ok
test("health check answers ok", async ({ request }) => {
  const response = await request.get(`${API_ORIGIN}/api/health`);

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
