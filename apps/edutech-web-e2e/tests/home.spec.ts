import { expect, test } from "@playwright/test";

// @scenario specs/apps/edutech/web/behaviours/home.feature: The home page shows the logo and the main heading
test("home page shows the logo and main heading", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByAltText("Next.js logo")).toBeVisible();
  await expect(page.locator("h1")).toContainText("To get started");
});

// @scenario specs/apps/edutech/web/behaviours/home.feature: The home page links open in a new tab without access to the opener
test("home page links open in a new tab without access to the opener", async ({
  page,
}) => {
  await page.goto("/");

  for (const name of ["Templates", "Learning", "Deploy Now", "Documentation"]) {
    const link = page.getByRole("link", { name });

    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
});
