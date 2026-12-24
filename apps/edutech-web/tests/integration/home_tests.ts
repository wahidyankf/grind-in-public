import { JSDOM } from "jsdom";
import { describe, expect, inject, it } from "vitest";

async function loadHome(): Promise<Document> {
  const response = await fetch(new URL("/", inject("integrationBaseUrl")));
  expect(response.status).toBe(200);

  return new JSDOM(await response.text()).window.document;
}

describe("GET /", () => {
  // @scenario specs/apps/edutech/web/behaviours/home.feature: The home page shows the logo and the main heading
  it("shows the logo and the main heading", async () => {
    expect.hasAssertions();
    const document = await loadHome();

    expect(document.querySelector('img[alt="Next.js logo"]')).not.toBeNull();
    expect(document.querySelector("h1")?.textContent).toContain("To get started");
  });

  // @scenario specs/apps/edutech/web/behaviours/home.feature: The home page links open in a new tab without access to the opener
  it("opens each outside link in a new tab without opener access", async () => {
    expect.hasAssertions();
    const document = await loadHome();

    for (const name of ["Templates", "Learning", "Deploy Now", "Documentation"]) {
      const link = [...document.querySelectorAll("a")].find(
        (anchor: Readonly<HTMLAnchorElement>) => anchor.textContent.trim() === name
      );

      expect(link, name).toBeDefined();
      expect(link?.getAttribute("target")).toBe("_blank");
      expect(link?.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });
});
