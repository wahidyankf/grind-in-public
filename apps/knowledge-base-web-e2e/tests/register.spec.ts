import { expect, test } from "@playwright/test";
import { recordRequests } from "./support/ui";

// @scenario specs/apps/knowledge-base/web/behaviours/register.feature: An invalid email or a password outside 8 to 64 characters shows a validation error and sends no request
test("shows a validation error for a malformed email and sends no request", async ({
  page,
}) => {
  const registerRequests = recordRequests(page, "/api/auth/register");
  await page.goto("/register");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password").fill("correct horse battery");

  await page.getByRole("button", { name: "Register" }).click();

  await expect(page.getByText("Enter a valid email")).toBeVisible();
  expect(registerRequests).toEqual([]);
});

// @scenario specs/apps/knowledge-base/web/behaviours/register.feature: An invalid email or a password outside 8 to 64 characters shows a validation error and sends no request
test("shows a validation error for a password under 8 characters and sends no request", async ({
  page,
}) => {
  const registerRequests = recordRequests(page, "/api/auth/register");
  await page.goto("/register");
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByLabel("Password").fill("abcdefg");

  await page.getByRole("button", { name: "Register" }).click();

  await expect(
    page.getByText("Password must be at least 8 characters"),
  ).toBeVisible();
  expect(registerRequests).toEqual([]);
});

// @scenario specs/apps/knowledge-base/web/behaviours/register.feature: An invalid email or a password outside 8 to 64 characters shows a validation error and sends no request
test("shows a validation error for a password over 64 characters and sends no request", async ({
  page,
}) => {
  const registerRequests = recordRequests(page, "/api/auth/register");
  await page.goto("/register");
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByLabel("Password").fill("a".repeat(65));

  await page.getByRole("button", { name: "Register" }).click();

  await expect(
    page.getByText("Password must be at most 64 characters"),
  ).toBeVisible();
  expect(registerRequests).toEqual([]);
});

// @scenario specs/apps/knowledge-base/web/behaviours/register.feature: A server rejection of the registration shows the server message
test("shows the server message when the server refuses a weak password", async ({
  page,
}) => {
  // The server checks the password before it writes anything, so no account is created.
  await page.goto("/register");
  await page.getByLabel("Email").fill("grace@example.com");
  await page.getByLabel("Password").fill("password");

  await page.getByRole("button", { name: "Register" }).click();

  await expect(page.getByRole("alert")).toHaveText(
    "Password must be 8 to 64 characters and not a common password",
  );
});
