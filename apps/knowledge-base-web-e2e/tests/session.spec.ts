import { expect, test } from "@playwright/test";
import {
  PASSWORD,
  logInThroughUi,
  newEmail,
  registerThroughUi,
} from "./support/ui";

// @scenario specs/apps/knowledge-base/web/behaviours/home.feature: A page reload signs the user out
test("a page reload signs the user out", async ({ page }) => {
  const email = newEmail();
  await registerThroughUi(page, email);
  await logInThroughUi(page, email, PASSWORD);
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();

  await page.reload();

  await expect(page.getByText("You are not signed in.")).toBeVisible();
});
