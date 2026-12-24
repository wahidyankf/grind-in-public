import { describe, expect, it } from "vitest";
import { runIfEntry } from "./entry.js";

describe("runIfEntry", () => {
  it("runs the function with its arguments when the script is this module", async () => {
    expect.hasAssertions();
    const calls: unknown[][] = [];
    await runIfEntry(
      "/app/dist/main.js",
      "file:///app/dist/main.js",
      (...args: unknown[]) => {
        calls.push(args);
      },
      "env",
      9000
    );
    expect(calls).toStrictEqual([["env", 9000]]);
  });

  it("does nothing when another script is the one Node started", async () => {
    expect.hasAssertions();
    const calls: unknown[] = [];
    await runIfEntry("/app/other.js", "file:///app/dist/main.js", () => {
      calls.push(true);
    });
    expect(calls).toStrictEqual([]);
  });

  it("does nothing when Node was started without a script path", async () => {
    expect.hasAssertions();
    const calls: unknown[] = [];
    await runIfEntry(undefined, "file:///app/dist/main.js", () => {
      calls.push(true);
    });
    expect(calls).toStrictEqual([]);
  });
});
