import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Backend, createAccount, pointFetchAt, startBackend } from "../support/backend";
import { renderRealAppAt } from "../support/real_app";

let backend: Backend;

beforeEach(async () => {
  backend = await startBackend();
  pointFetchAt(backend.origin);
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  await backend.close();
});

describe("home page with the real backend", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/home.feature: The home page tells a visitor they are not signed in
  it("tells a visitor they are not signed in", async () => {
    expect.hasAssertions();
    await renderRealAppAt("/");

    await expect(screen.findByText("You are not signed in.")).resolves.toBeDefined();
  });

  // @scenario specs/apps/knowledge-base/web/behaviours/home.feature: The navigation links reach the home, register and log in pages
  it.each([
    ["Home", "/login", "You are not signed in."],
    ["Register", "/", "Email"],
    ["Log in", "/", "Email"],
  ])("the %s link reaches its page", async (link, start, expected) => {
    expect.hasAssertions();
    await renderRealAppAt(start);

    fireEvent.click(screen.getByRole("link", { name: link }));

    await expect(screen.findByText(expected)).resolves.toBeDefined();
  });

  // @scenario specs/apps/knowledge-base/web/behaviours/home.feature: A page reload signs the user out
  it("a page reload signs the user out", async () => {
    expect.hasAssertions();
    await createAccount(backend.origin, "ada@example.com", "correct horse battery");
    await renderRealAppAt("/login");
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct horse battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    await expect(screen.findByText("Signed in as ada@example.com")).resolves.toBeDefined();

    cleanup();
    await renderRealAppAt("/");

    await expect(screen.findByText("You are not signed in.")).resolves.toBeDefined();
  });
});
