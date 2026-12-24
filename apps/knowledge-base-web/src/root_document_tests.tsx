import { RouterProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getRouter } from "./router";

describe("root document", () => {
  it("declares the utf-8 charset that the HTML standard allows", async () => {
    expect.hasAssertions();
    const router = getRouter();
    await router.load();

    expect(renderToStaticMarkup(<RouterProvider router={router} />)).toContain('<meta charSet="utf-8"/>');
  });
});
