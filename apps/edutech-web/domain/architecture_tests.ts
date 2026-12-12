/** @vitest-environment node */
// Layer boundaries for the edutech-web domain. Biome bans names; this test allow-lists them. Every TypeScript module
// (.ts, .tsx, .mts, .cts) in the domain is read as text at run time, so a new file is always seen. Each import is
// resolved to the file it names, and the domain may name only domain files. The file-system read is the one exception
// to the hermetic rule, waived in biome.json.
import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const DOMAIN = fileURLToPath(new URL("./", import.meta.url));

const SOURCE_FILE = /\.(?:ts|tsx|mts|cts)$/;
// Matches a test module however an import names it, including the .js that a TypeScript import uses.
const TEST_FILE = /_tests\.[cm]?[jt]sx?$/;

// Covers import, export from, side-effect import, dynamic import, and require, with a quoted or template-literal
// target, across line breaks.
const SPECIFIER =
  /\bfrom\s*["'\x60]([^"'\x60]+)["'\x60]|^\s*import\s*["'\x60]([^"'\x60]+)["'\x60]|\bimport\s*\(\s*["'\x60]([^"'\x60]+)["'\x60]\s*\)|\brequire\s*\(\s*["'\x60]([^"'\x60]+)["'\x60]\s*\)/gm;

// An import( or require( whose target is not a plain literal, such as a variable, a concatenation, or a template with
// a substitution. Such a target cannot be resolved, so it is a breach wherever it appears.
const NOT_A_LITERAL =
  /\b(?:import|require)\s*\((?!\s*(["'\x60])[^"'\x60\x24{}]*\1\s*\))/g;
const UNRESOLVED = "<unresolved>";

// Joins the parts of a breach message, so each breach reads as one line in the failure output.
function say(...parts: string[]): string {
  return parts.join("");
}

function specifiersOf(source: string): string[] {
  const named = [...source.matchAll(SPECIFIER)].map(
    (m) => m[1] ?? m[2] ?? m[3] ?? m[4] ?? "",
  );
  const unresolved = [...source.matchAll(NOT_A_LITERAL)].map(() => UNRESOLVED);
  return [...named, ...unresolved];
}

const modules = readdirSync(DOMAIN, { encoding: "utf8", recursive: true })
  .map((file) => file.split(sep).join("/"))
  .filter((file) => SOURCE_FILE.test(file) && !TEST_FILE.test(file));

function importBreaches(file: string, source: string): string[] {
  const breaches: string[] = [];
  for (const specifier of specifiersOf(source)) {
    if (specifier === UNRESOLVED) {
      breaches.push(say(file, " has an import whose target is not a literal"));
    } else if (!specifier.startsWith(".")) {
      breaches.push(say(file, " imports the package ", specifier));
    } else {
      const target = new URL(specifier, "file:///domain/".concat(file))
        .pathname;
      if (!target.startsWith("/domain/") || TEST_FILE.test(target))
        breaches.push(say(file, " imports ", specifier));
    }
  }
  return breaches;
}

describe("domain boundaries", () => {
  it("reads the domain, so the rules below cannot pass vacuously", () => {
    expect(modules.length).toBeGreaterThan(0);
  });

  it("imports only domain modules, and no package, framework, app, or test code", () => {
    const breaches = modules.flatMap((file) =>
      importBreaches(file, readFileSync(join(DOMAIN, file), "utf8")),
    );
    expect(breaches).toEqual([]);
  });

  it("never reads process or calls require", () => {
    const breaches = modules.flatMap((file) => {
      const source = readFileSync(join(DOMAIN, file), "utf8");
      return [
        ...(/\bprocess\b/.test(source) ? [`${file} reads process`] : []),
        ...(/\brequire\b/.test(source) ? [`${file} uses require`] : []),
      ];
    });
    expect(breaches).toEqual([]);
  });
});
