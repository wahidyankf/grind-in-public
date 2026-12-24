import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Home from "./page";

// Vitest globals are off, so RTL does not clean up the DOM between tests.
afterEach(cleanup);

describe("Home", () => {
  // @scenario specs/apps/edutech/web/behaviours/home.feature: The home page shows the logo and the main heading
  it("shows the Next.js logo", () => {
    expect.hasAssertions();
    render(<Home />);

    expect(screen.getByAltText("Next.js logo")).toBeDefined();
  });

  // @scenario specs/apps/edutech/web/behaviours/home.feature: The home page shows the logo and the main heading
  it("shows the main heading", () => {
    expect.hasAssertions();
    const { container } = render(<Home />);

    expect(container.querySelector("h1")?.textContent).toContain("To get started");
  });

  // @scenario specs/apps/edutech/web/behaviours/home.feature: The home page links open in a new tab without access to the opener
  it("opens each outside link in a new tab without opener access", () => {
    expect.hasAssertions();
    render(<Home />);

    for (const name of ["Templates", "Learning", "Deploy Now", "Documentation"]) {
      const link = screen.getByText(name, { selector: "a" });

      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });
});
