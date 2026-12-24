// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RootLayout from "./layout";

describe("RootLayout", () => {
  it("wraps the page in an English document with the font variables", () => {
    expect.hasAssertions();
    const markup = renderToStaticMarkup(
      <RootLayout params={Promise.resolve({})}>
        <p>page body</p>
      </RootLayout>
    );

    expect(markup).toContain('<html lang="en"');
    expect(markup).toContain("--font-geist-sans");
    expect(markup).toContain("--font-geist-mono");
    expect(markup).toContain("<body><p>page body</p></body>");
  });
});
