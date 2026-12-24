import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Backend, createAccount, pointFetchAt, startBackend } from "../support/backend";
import { renderRealAppAt } from "../support/real_app";

let backend: Backend;
let requested: string[];

beforeEach(async () => {
  backend = await startBackend();
  requested = pointFetchAt(backend.origin);
  await createAccount(backend.origin, "ada@example.com", "correct horse battery");
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  await backend.close();
});

function fillLogin(email: string, password: string): void {
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));
}

describe("log in page with the real backend", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/login.feature: A valid login shows the signed-in home page
  it("shows the signed-in home page after a valid login", async () => {
    expect.hasAssertions();
    await renderRealAppAt("/login");

    fillLogin("ada@example.com", "correct horse battery");

    await expect(screen.findByText("Signed in as ada@example.com")).resolves.toBeDefined();
  });

  // @scenario specs/apps/knowledge-base/web/behaviours/login.feature: A wrong password shows the server message
  it("shows the server message for a wrong password", async () => {
    expect.hasAssertions();
    await renderRealAppAt("/login");

    fillLogin("ada@example.com", "wrong password here");

    const alert = await screen.findByRole("alert");

    expect(alert.textContent).toBe("Invalid email or password");
  });

  // @scenario specs/apps/knowledge-base/web/behaviours/login.feature: An invalid email or an empty password shows a validation error and sends no request
  it.each([
    ["not-an-email", "correct horse battery", "Enter a valid email"],
    ["ada@example.com", "", "Enter your password"],
  ])("shows '%s' and '%s' as a validation error and sends no request", async (email, password, message) => {
    expect.hasAssertions();
    await renderRealAppAt("/login");

    fillLogin(email, password);

    const alert = await screen.findByRole("alert");

    expect(alert.textContent).toBe(message);
    expect(requested.filter((url) => url.includes("/api/auth/login"))).toStrictEqual([]);
  });
});
