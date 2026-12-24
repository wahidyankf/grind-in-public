import { describe, expect, it } from "vitest";
import { getRouter } from "./router";

describe("getRouter", () => {
  it("builds a router over the home, register and log in pages", () => {
    expect.hasAssertions();
    const router = getRouter();

    expect(Object.keys(router.routesByPath).toSorted()).toStrictEqual(["/", "/login", "/register"]);
  });
});
