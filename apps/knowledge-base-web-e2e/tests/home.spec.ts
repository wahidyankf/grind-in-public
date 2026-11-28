import { expect, test } from "@playwright/test";

// @scenario specs/apps/knowledge-base/web/behaviours/home.feature: The home page tells a visitor they are not signed in
test("the home page tells a visitor they are not signed in", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.getByText("You are not signed in.")).toBeVisible();
});
