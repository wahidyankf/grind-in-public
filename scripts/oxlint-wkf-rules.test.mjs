import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

const PLUGIN = path.resolve(import.meta.dirname, "oxlint-wkf-rules.mjs");
const OXLINT = path.resolve(import.meta.dirname, "..", "node_modules", ".bin", "oxlint");
const DIAGNOSTIC = /^(?<file>.+?):(?<line>\d+):\d+: .* \[Error\/wkf\((?<rule>[^)]+)\)\]$/u;
const CATEGORIES = ["correctness", "suspicious", "perf", "style", "pedantic", "restriction", "nursery"];
const RULES = ["no-clock-new-date", "no-exports-in-test", "no-implicit-any-let"];

/**
 * Lints the given files with only the wkf rules on.
 * @param {Record<string, string>} files File names and their text.
 * @returns {string[]} "file:line rule" for each diagnostic.
 */
function lint(files) {
  const dir = mkdtempSync(path.join(tmpdir(), "wkf-rules-"));
  try {
    for (const [name, text] of Object.entries(files)) {
      writeFileSync(path.join(dir, name), text);
    }
    const categories = Object.fromEntries(CATEGORIES.map((category) => [category, "off"]));
    const rules = Object.fromEntries(RULES.map((rule) => [`wkf/${rule}`, "error"]));
    writeFileSync(path.join(dir, ".oxlintrc.json"), JSON.stringify({ categories, jsPlugins: [PLUGIN], rules }));
    const run = spawnSync(OXLINT, ["-c", ".oxlintrc.json", "--format", "unix", ...Object.keys(files)], {
      cwd: dir,
      encoding: "utf8",
    });
    return run.stdout
      .split("\n")
      .map((line) => DIAGNOSTIC.exec(line)?.groups)
      .filter((groups) => groups !== undefined)
      .map(({ file, line, rule }) => `${file}:${line} ${rule}`)
      .toSorted();
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
}

await test("no-clock-new-date finds a zero-argument Date after a regex literal or JSX text", () => {
  const found = lint({
    "clock.tsx": "const q = /'/u;\nnew Date();\nconst a = <p>Don't</p>;\nnew Date();\n",
  });
  assert.deepEqual(found, ["clock.tsx:2 no-clock-new-date", "clock.tsx:4 no-clock-new-date"]);
});

await test("no-clock-new-date leaves a Date with an argument alone", () => {
  assert.deepEqual(lint({ "args.ts": "new Date(0);\nnew Date('2026-01-01');\n" }), []);
});

await test("no-exports-in-test reports an export in a file that declares tests", () => {
  const found = lint({
    "a_tests.ts":
      "import { describe, it } from 'vitest';\nexport const x = 1;\ndescribe('a', () => { it('b', () => {}); });\n",
  });
  assert.deepEqual(found, ["a_tests.ts:2 no-exports-in-test"]);
});

await test("no-exports-in-test leaves an export in a file with no tests alone", () => {
  assert.deepEqual(lint({ "helper.ts": "export const y = 2;\n" }), []);
});

await test("no-implicit-any-let reports a let with no type and no initializer only", () => {
  const found = lint({
    "let.ts": "let z;\nlet w: number;\nlet v = 1;\nfor (const k of [1]) { void k; }\nz = 1; void z; void w; void v;\n",
  });
  assert.deepEqual(found, ["let.ts:1 no-implicit-any-let"]);
});
