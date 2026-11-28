import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type Backend,
  createAccount,
  pointFetchAt,
  startBackend,
} from "../support/backend";
import { renderRealAppAt } from "../support/real_app";

let backend: Backend;
let requested: string[];

beforeEach(async () => {
  backend = await startBackend();
  requested = pointFetchAt(backend.origin);
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  await backend.close();
});

function fillRegister(email: string, password: string) {
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole("button", { name: "Register" }));
}

describe("register page with the real backend", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/register.feature: A valid registration sends the user to the log in page
  it("sends the user to the log in page after a valid registration", async () => {
    await renderRealAppAt("/register");

    fillRegister("ada@example.com", "correct horse battery");

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeTruthy();
  });

  // @scenario specs/apps/knowledge-base/web/behaviours/register.feature: An invalid email or a password outside 8 to 64 characters shows a validation error and sends no request
  it.each([
    ["not-an-email", "correct horse battery", "Enter a valid email"],
    ["ada@example.com", "abcdefg", "Password must be at least 8 characters"],
    [
      "ada@example.com",
      "a".repeat(65),
      "Password must be at most 64 characters",
    ],
  ])(
    "shows '%s' and '%s' as a validation error and sends no request",
    async (email, password, message) => {
      await renderRealAppAt("/register");

      fillRegister(email, password);

      expect((await screen.findByRole("alert")).textContent).toBe(message);
      expect(
        requested.filter((url) => url.includes("/api/auth/register")),
      ).toEqual([]);
    },
  );

  // @scenario specs/apps/knowledge-base/web/behaviours/register.feature: A server rejection of the registration shows the server message
  it.each([
    ["ada@example.com", "correct horse battery", "Email is already registered"],
    [
      "grace@example.com",
      "password",
      "Password must be 8 to 64 characters and not a common password",
    ],
  ])(
    "shows the server message when '%s' with '%s' is refused",
    async (email, password, message) => {
      await createAccount(
        backend.origin,
        "ada@example.com",
        "correct horse battery",
      );
      await renderRealAppAt("/register");

      fillRegister(email, password);

      expect((await screen.findByRole("alert")).textContent).toBe(message);
    },
  );
});
