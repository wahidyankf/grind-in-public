import { expect, test } from "@playwright/test";
import { recordRequests } from "./support/ui";

// @scenario specs/apps/knowledge-base/web/behaviours/login.feature: An invalid email or an empty password shows a validation error and sends no request
test("shows a validation error for a malformed email and sends no request", async ({
  page,
}) => {
  const loginRequests = recordRequests(page, "/api/auth/login");
  await page.goto("/login");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password").fill("correct horse battery");

  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page.getByText("Enter a valid email")).toBeVisible();
  expect(loginRequests).toEqual([]);
});

// @scenario specs/apps/knowledge-base/web/behaviours/login.feature: An invalid email or an empty password shows a validation error and sends no request
test("shows a validation error for an empty password and sends no request", async ({
  page,
}) => {
  const loginRequests = recordRequests(page, "/api/auth/login");
  await page.goto("/login");
  await page.getByLabel("Email").fill("ada@example.com");

  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page.getByText("Enter your password")).toBeVisible();
  expect(loginRequests).toEqual([]);
});
