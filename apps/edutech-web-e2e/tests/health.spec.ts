import { expect, test } from "@playwright/test";

// @scenario specs/apps/edutech/web/behaviours/home.feature: The health route answers ok
test("health route answers ok", async ({ request }) => {
  const response = await request.get("/api/health");

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
