import assert from "node:assert/strict";
import { test } from "node:test";
import { blankNonCode, findClockReads, globToRegExp } from "./check-hermetic-clock.mjs";

const DOLLAR = String.fromCodePoint(36);

await test("a zero-argument Date construction is found on its line", () => {
  assert.deepEqual(findClockReads("const a = 1;\nconst now = new Date();\n"), [2]);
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

await test("blanking keeps line breaks so that later lines keep their numbers", () => {
  assert.equal(blankNonCode("a /* x\ny */ b\n").split("\n").length, 3);
});

await test("globs match nested test paths and not sibling directories", () => {
  const re = globToRegExp("apps/edutech-web/app/**/*_tests.tsx");
  assert.equal(re.test("apps/edutech-web/app/page_tests.tsx"), true);
  assert.equal(re.test("apps/edutech-web/app/deep/x/a_tests.tsx"), true);
  assert.equal(re.test("apps/edutech-web/app/page.tsx"), false);
  assert.equal(re.test("apps/edutech-web/domain/a_tests.tsx"), false);
});
