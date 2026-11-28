import { expect, test } from "@playwright/test";
import {
  PASSWORD,
  logInThroughUi,
  newEmail,
  registerThroughUi,
} from "./support/ui";

// @scenario specs/apps/knowledge-base/web/behaviours/register.feature: A valid registration sends the user to the log in page
test("register sends the user to the log in page", async ({ page }) => {
  await registerThroughUi(page, newEmail());

  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
});

// @scenario specs/apps/knowledge-base/web/behaviours/register.feature: A server rejection of the registration shows the server message
test("registering the same email twice shows an error", async ({ page }) => {
  const email = newEmail();
  await registerThroughUi(page, email);
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();

  await registerThroughUi(page, email);

  await expect(page.getByRole("alert")).toHaveText(
    "Email is already registered",
  );
});

// @scenario specs/apps/knowledge-base/web/behaviours/login.feature: A wrong password shows the server message
test("logging in with a wrong password shows an error", async ({ page }) => {
  const email = newEmail();
  await registerThroughUi(page, email);
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();

  await logInThroughUi(page, email, "wrong horse battery");

  await expect(page.getByRole("alert")).toHaveText("Invalid email or password");
});

// @scenario specs/apps/knowledge-base/web/behaviours/login.feature: A valid login shows the signed-in home page
test("logging in with the right password shows the signed-in home page", async ({
  page,
}) => {
  const email = newEmail();
  await registerThroughUi(page, email);
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();

  await logInThroughUi(page, email, PASSWORD);

  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();
});
