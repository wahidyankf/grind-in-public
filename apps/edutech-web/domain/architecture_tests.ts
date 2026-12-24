// @vitest-environment node
// Layer boundaries for the edutech-web domain. oxlint bans names; this test allow-lists them. Every TypeScript module
// (.ts, .tsx, .mts, .cts) in the domain is read as text at run time, so a new file is always seen. Each import is
// resolved to the file it names, and the domain may name only domain files. The file-system read is the one exception
// to the hermetic rule, waived in .oxlintrc.json.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const DOMAIN = import.meta.dirname;

const SOURCE_FILE = /\.(?:ts|tsx|mts|cts)$/u;
// Matches a test module however an import names it, including the .js that a TypeScript import uses.
const TEST_FILE = /_tests\.[cm]?[jt]sx?$/u;

// Covers import, export from, side-effect import, dynamic import, and require, with a quoted or template-literal
// target, across line breaks.
const SPECIFIER =
  /\bfrom\s*["'\u0060](?<spec1>[^"'\u0060]+)["'\u0060]|^\s*import\s*["'\u0060](?<spec2>[^"'\u0060]+)["'\u0060]|\bimport\s*\(\s*["'\u0060](?<spec3>[^"'\u0060]+)["'\u0060]\s*\)|\brequire\s*\(\s*["'\u0060](?<spec4>[^"'\u0060]+)["'\u0060]\s*\)/gmu;

// An import( or require( whose target is not a plain literal, such as a variable, a concatenation, or a template with
// a substitution. Such a target cannot be resolved, so it is a breach wherever it appears.
const NOT_A_LITERAL = /\b(?:import|require)\s*\((?!\s*(?<quote>["'\u0060])[^"'\u0060\u0024{}]*\k<quote>\s*\))/gu;
const UNRESOLVED = "<unresolved>";

// Joins the parts of a breach message, so each breach reads as one line in the failure output.
function say(...parts: readonly string[]): string {
  return parts.join("");
}

function specifiersOf(source: string): string[] {
  const named = [...source.matchAll(SPECIFIER)].map(
    (m: Readonly<RegExpMatchArray>) => m[1] ?? m[2] ?? m[3] ?? m[4] ?? ""
  );
  const unresolved = [...source.matchAll(NOT_A_LITERAL)].map(() => UNRESOLVED);
  return [...named, ...unresolved];
}

const modules = readdirSync(DOMAIN, { encoding: "utf8", recursive: true })
  .map((file) => file.split(path.sep).join("/"))
  .filter((file) => SOURCE_FILE.test(file) && !TEST_FILE.test(file));

function importBreaches(file: string, source: string): string[] {
  const breaches: string[] = [];
  for (const specifier of specifiersOf(source)) {
    if (specifier === UNRESOLVED) {
      breaches.push(say(file, " has an import whose target is not a literal"));
    } else if (specifier.startsWith(".")) {
      const target = new URL(specifier, "file:///domain/".concat(file)).pathname;
      if (!target.startsWith("/domain/") || TEST_FILE.test(target)) {
        breaches.push(say(file, " imports ", specifier));
      }
    } else {
      breaches.push(say(file, " imports the package ", specifier));
    }
  }
  return breaches;
}

// The text patterns that the domain must never use: process access and the CommonJS require call.
const FORBIDDEN_READS: readonly (readonly [RegExp, string])[] = [
  [/\bprocess\b/u, "reads process"],
  [/\brequire\b/u, "uses require"],
];

describe("domain boundaries", () => {
  it("reads the domain, so the rules below cannot pass vacuously", () => {
    expect.hasAssertions();
    expect(modules.length).toBeGreaterThan(0);
  });

  it("imports only domain modules, and no package, framework, app, or test code", () => {
    expect.hasAssertions();
    const breaches = modules.flatMap((file) => importBreaches(file, readFileSync(path.join(DOMAIN, file), "utf8")));
    expect(breaches).toStrictEqual([]);
  });

  it("never reads process or calls require", () => {
    expect.hasAssertions();
    const breaches = modules.flatMap((file) => {
      const source = readFileSync(path.join(DOMAIN, file), "utf8");
      return FORBIDDEN_READS.filter(([pattern]) => pattern.test(source)).map(([, reason]) => `${file} ${reason}`);
    });
    expect(breaches).toStrictEqual([]);
  });
});
