import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { findClockReads, globToRegExp, hermeticScopesFrom, scopeFiles } from "./check-hermetic-clock.mjs";

const DOLLAR = String.fromCodePoint(36);

await test("a zero-argument Date construction is found on its line", () => {
  assert.deepEqual(findClockReads("const a = 1;\nconst now = new Date();\n"), [2]);
});

await test("a bare new Date reads the clock too", () => {
  assert.deepEqual(findClockReads("const now = new Date;\n"), [1]);
});

await test("a Date with an argument, or a Date.now call, is not a clock read here", () => {
  assert.deepEqual(findClockReads("new Date(0);\nnew Date('2026-01-01');\nDate.now();\n"), []);
});

await test("prose in comments and strings is not code", () => {
  const source = "// new Date() is banned\nconst s = \"new Date()\";\nconst t = 'new Date()';\n/* new Date() */\n";
  assert.deepEqual(findClockReads(source), []);
});

await test("a template literal with a substitution still counts its code", () => {
  const source = ["const x = ", "`", DOLLAR, "{new Date()}", "`;", "\n"].join("");
  assert.deepEqual(findClockReads(source), [1]);
});

await test("a template literal's own text is not code", () => {
  const source = ["const x = ", "`", "new Date()", "`;", "\n"].join("");
  assert.deepEqual(findClockReads(source), []);
});

await test("a regular expression literal that holds a quote does not hide the code after it", () => {
  assert.deepEqual(findClockReads("const q = /'/u;\nnew Date();\n"), [2]);
});

await test("a regular expression literal that holds the call text is not code", () => {
  assert.deepEqual(findClockReads("const r = /new Date()/u;\n"), []);
});

await test("an apostrophe in JSX text does not hide the code after it", () => {
  assert.deepEqual(findClockReads("const a = <p>Don't</p>;\nnew Date();\n", "page.tsx"), [2]);
});

await test("the call text in JSX text is not code", () => {
  assert.deepEqual(findClockReads("const a = <p>new Date()</p>;\n", "page.tsx"), []);
});

await test("globs match nested test paths and not sibling directories", () => {
  const re = globToRegExp("apps/edutech-web/app/**/*_tests.tsx");
  assert.equal(re.test("apps/edutech-web/app/page_tests.tsx"), true);
  assert.equal(re.test("apps/edutech-web/app/deep/x/a_tests.tsx"), true);
  assert.equal(re.test("apps/edutech-web/app/page.tsx"), false);
  assert.equal(re.test("apps/edutech-web/domain/a_tests.tsx"), false);
});

const ROOT_CONFIG = path.join(import.meta.dirname, "..", ".oxlintrc.json");
const SIX_SCOPES = [
  "apps/knowledge-base-be/src/**/*_tests.ts",
  "apps/knowledge-base-be/tests/doubles/**/*.ts",
  "apps/edutech-web/app/**/*_tests.ts",
  "apps/edutech-web/app/**/*_tests.tsx",
  "apps/edutech-web/domain/**/*_tests.ts",
  "apps/edutech-web/tests/doubles/**/*.ts",
];
const CONFIG = `{
  // Comments may hold "quotes" and // markers.
  "overrides": [
    {
      "files": ["apps/x/**/*_tests.ts", "apps/y/*.ts"],
      "rules": {
        // The reason for this override.
        "wkf/no-clock-new-date": "error"
      }
    }
  ]
}`;

await test("the root oxlint config holds the six hermetic clock scopes", () => {
  assert.deepEqual(hermeticScopesFrom(readFileSync(ROOT_CONFIG, "utf8")), SIX_SCOPES);
});

await test("the scopes are the files of the override that enables the clock rule, comments ignored", () => {
  assert.deepEqual(hermeticScopesFrom(CONFIG), ["apps/x/**/*_tests.ts", "apps/y/*.ts"]);
});

await test("a config with no override that enables the clock rule is refused", () => {
  assert.throws(() => hermeticScopesFrom(CONFIG.replace('"error"', '"off"')), /enables wkf\/no-clock-new-date/u);
  assert.throws(() => hermeticScopesFrom('{"overrides": []}'), /enables wkf\/no-clock-new-date/u);
});

await test("a scope with glob syntax this check cannot read is refused", () => {
  assert.throws(() => hermeticScopesFrom(CONFIG.replace("apps/y/*.ts", "apps/{y,z}/*.ts")), /unsupported scope/u);
});

await test("each scope selects only the tracked files it names", () => {
  const files = ["apps/x/a_tests.ts", "apps/x/a.ts", "apps/y/b.ts"];
  assert.deepEqual(scopeFiles(files, ["apps/x/**/*_tests.ts", "apps/y/*.ts"]), ["apps/x/a_tests.ts", "apps/y/b.ts"]);
});

await test("scopes that match no tracked file are refused", () => {
  assert.throws(() => scopeFiles(["apps/z.ts"], ["apps/x/**/*_tests.ts"]), /match no file/u);
});
