import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";

export const PASSWORD = "correct horse battery";

// Each test uses its own synthetic email, so runs do not clash in the shared database.
export function newEmail(): string {
  return `user-${randomUUID()}@example.test`;
}

export async function registerThroughUi(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.goto("/register");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Register" }).click();
}

export async function logInThroughUi(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

// Collects the URLs of requests whose address contains the given text, so a test can show that none was sent.
export function recordRequests(page: Page, text: string): string[] {
  const seen: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes(text)) {
      seen.push(request.url());
    }
  });
  return seen;
}
