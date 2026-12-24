import { describe, expect, it } from "vitest";
import { buildApiProxy } from "./api_proxy";

describe("buildApiProxy", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/proxy.feature: Requests to /api on the web origin reach the backend
  it("forwards /api to the API port it is given", () => {
    expect.hasAssertions();
    expect(buildApiProxy(8200)).toStrictEqual({
      "/api": { target: "http://localhost:8200" },
    });
  });
});
