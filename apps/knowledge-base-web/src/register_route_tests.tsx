import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderAtPath } from "../tests/support/memory_app";
import { stubFetchJson } from "../tests/support/fetch_double";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("register page", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/register.feature: A valid registration sends the user to the log in page
  it("sends the user to the log in page after a valid registration", async () => {
    expect.hasAssertions();
    stubFetchJson(201, { email: "ada@example.com", id: "1" });
    await renderAtPath("/register");
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct horse battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Register" }));

    await expect(screen.findByRole("heading", { name: "Log in" })).resolves.toBeDefined();
  });
});
