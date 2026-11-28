import { expect, test } from "@playwright/test";

// @scenario specs/apps/knowledge-base/web/behaviours/home.feature: The navigation links reach the home, register and log in pages
test("the Home link reaches the home page", async ({ page }) => {
  await page.goto("/login");

  await page.getByRole("link", { name: "Home" }).click();

  await expect(page.getByText("You are not signed in.")).toBeVisible();
});

// @scenario specs/apps/knowledge-base/web/behaviours/home.feature: The navigation links reach the home, register and log in pages
test("the Register link reaches the register page", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("link", { name: "Register" }).click();

  await expect(page.getByLabel("Email")).toBeVisible();
});

// @scenario specs/apps/knowledge-base/web/behaviours/home.feature: The navigation links reach the home, register and log in pages
test("the Log in link reaches the log in page", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("link", { name: "Log in" }).click();

  await expect(page.getByLabel("Email")).toBeVisible();
});
