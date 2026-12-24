import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderAtPath } from "../tests/support/memory_app";
import { stubFetchJson } from "../tests/support/fetch_double";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("log in page", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/login.feature: A valid login shows the signed-in home page
  it("shows the signed-in home page after a valid login", async () => {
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
  });
});
