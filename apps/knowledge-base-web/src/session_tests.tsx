import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderAtPath } from "../tests/support/memory_app";
import { stubFetchJson } from "../tests/support/fetch_double";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("session", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/home.feature: A page reload signs the user out
  it("a page reload signs the user out because the session lives in memory", async () => {
    expect.hasAssertions();
    stubFetchJson(200, {
      accessToken: "token",
      expiresIn: 900,
      tokenType: "bearer",
      user: { email: "ada@example.com", id: "1" },
    });
    await renderAtPath("/login");
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct horse battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    await expect(screen.findByText("Signed in as ada@example.com")).resolves.toBeDefined();

    // A reload tears the page down and starts the app again, with no stored session.
    cleanup();
    await renderAtPath("/");

    await expect(screen.findByText("You are not signed in.")).resolves.toBeDefined();
  });
});
