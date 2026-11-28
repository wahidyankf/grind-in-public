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
    stubFetchJson(200, {
      accessToken: "token",
      tokenType: "bearer",
      expiresIn: 900,
      user: { id: "1", email: "ada@example.com" },
    });
    await renderAtPath("/login");
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct horse battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(
      await screen.findByText("Signed in as ada@example.com"),
    ).toBeTruthy();

    // A reload tears the page down and starts the app again, with no stored session.
    cleanup();
    await renderAtPath("/");

    expect(await screen.findByText("You are not signed in.")).toBeTruthy();
  });
});
