import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderAtPath } from "../tests/support/memory_app";

afterEach(() => {
  cleanup();
});

describe("home page", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/home.feature: The home page tells a visitor they are not signed in
  it("tells a visitor they are not signed in", async () => {
    expect.hasAssertions();
    await renderAtPath("/");

    await expect(screen.findByText("You are not signed in.")).resolves.toBeDefined();
  });
});
