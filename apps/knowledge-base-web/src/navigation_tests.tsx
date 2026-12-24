import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderAtPath } from "../tests/support/memory_app";

afterEach(() => {
  cleanup();
});

describe("navigation links", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/home.feature: The navigation links reach the home, register and log in pages
  it("the Home link reaches the home page", async () => {
    expect.hasAssertions();
    await renderAtPath("/login");

    fireEvent.click(screen.getByRole("link", { name: "Home" }));

    await expect(screen.findByText("You are not signed in.")).resolves.toBeDefined();
  });

  // @scenario specs/apps/knowledge-base/web/behaviours/home.feature: The navigation links reach the home, register and log in pages
  it("the Register link reaches the register page", async () => {
    expect.hasAssertions();
    await renderAtPath("/");

    fireEvent.click(screen.getByRole("link", { name: "Register" }));

    await expect(screen.findByLabelText("Email")).resolves.toBeDefined();
    expect(screen.getByRole("heading", { name: "Register" })).toBeDefined();
  });

  // @scenario specs/apps/knowledge-base/web/behaviours/home.feature: The navigation links reach the home, register and log in pages
  it("the Log in link reaches the log in page", async () => {
    expect.hasAssertions();
    await renderAtPath("/");

    fireEvent.click(screen.getByRole("link", { name: "Log in" }));

    await expect(screen.findByLabelText("Email")).resolves.toBeDefined();
    expect(screen.getByRole("heading", { name: "Log in" })).toBeDefined();
  });
});
