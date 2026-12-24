// Layer boundaries for knowledge-base-be. oxlint bans names; this test allow-lists them. Every TypeScript module
// (.ts, .tsx, .mts, .cts) is read as text, each import specifier is resolved to the file it names, and that file's
// layer decides the answer. The source tree is read at run time, so a new module is always seen. This is the one unit
// test that reads the file system: .oxlintrc.json waives the hermetic file-system ban for this file only.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = import.meta.dirname;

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

const sources: Record<string, string> = Object.fromEntries(
  readdirSync(SRC, { encoding: "utf8", recursive: true })
    .map((file) => file.split(path.sep).join("/"))
    .filter((file) => SOURCE_FILE.test(file))
    .map((file) => [file, readFileSync(path.join(SRC, file), "utf8")])
);

type Layer = "domain" | "application" | "inbound" | "outbound" | "app" | "composition" | "other";

interface Module {
  path: string;
  source: string;
  layer: Layer;
}

// A .tsx, .mts, or .cts module is checked as its .ts twin, so app.mts is the app layer.
function layerOf(file: string): Layer {
  const base = file.replace(/\.(?:tsx|mts|cts)$/u, ".ts");
  if (base.startsWith("domain/")) {
    return "domain";
  }
  if (base.startsWith("application/")) {
    return "application";
  }
  if (base.startsWith("adapters/inbound/")) {
    return "inbound";
  }
  if (base.startsWith("adapters/outbound/")) {
    return "outbound";
  }
  if (base === "app.ts") {
    return "app";
  }
  if (["main.ts", "config.ts", "entry.ts", "migrate.ts"].includes(base)) {
    return "composition";
  }
  return "other";
}

// The path under src that a relative specifier names, such as "adapters/outbound/db.js".
function targetOf(from: string, specifier: string): string {
  return new URL(specifier, "file:///src/".concat(from)).pathname.slice("/src/".length);
}

const production: Module[] = Object.entries(sources)
  .map(([file, source]) => ({ layer: layerOf(file), path: file, source }))
  .filter((m) => !TEST_FILE.test(m.path));

const inLayer = (layer: Layer): Module[] => production.filter((m) => m.layer === layer);

// Lists each import that leaves the allowed layers, each package import when packages are not allowed, and each
// import of test code.
function importBreaches(m: Module, allowed: readonly Layer[], allowPackages: boolean): string[] {
  const breaches: string[] = [];
  for (const specifier of specifiersOf(m.source)) {
    if (specifier === UNRESOLVED) {
      breaches.push(say(m.path, " has an import whose target is not a literal"));
    } else if (specifier.startsWith(".")) {
      const target = targetOf(m.path, specifier);
      if (TEST_FILE.test(target)) {
        breaches.push(say(m.path, " imports test code ", specifier));
      } else if (!allowed.includes(layerOf(target))) {
        breaches.push(say(m.path, " imports ", specifier, " (", layerOf(target), ")"));
      }
    } else if (!allowPackages) {
      breaches.push(say(m.path, " imports the package ", specifier));
    }
  }
  return breaches;
}

function ambientBreaches(m: Module): string[] {
  const breaches: string[] = [];
  if (/\bprocess\b/u.test(m.source)) {
    breaches.push(say(m.path, " reads process"));
  }
  if (/\brequire\b/u.test(m.source)) {
    breaches.push(say(m.path, " uses require"));
  }
  return breaches;
}

describe("layer boundaries", () => {
  it("reads every layer, so the rules below cannot pass vacuously", () => {
    expect.hasAssertions();
    for (const layer of ["domain", "application", "inbound", "outbound"] as const) {
      expect(inLayer(layer).length, layer).toBeGreaterThan(0);
    }
    expect(production.some((m) => m.layer === "app")).toBe(true);
  });

  it("domain and application import only their own layers, and no package", () => {
    expect.hasAssertions();
    const breaches = [
      ...inLayer("domain").flatMap((m) => importBreaches(m, ["domain"], false)),
      ...inLayer("application").flatMap((m) => importBreaches(m, ["domain", "application"], false)),
    ];
    expect(breaches).toStrictEqual([]);
  });

  it("domain and application never read process or call require", () => {
    expect.hasAssertions();
    const breaches = [...inLayer("domain"), ...inLayer("application")].flatMap((m) => ambientBreaches(m));
    expect(breaches).toStrictEqual([]);
  });

  it("inbound adapters import no outbound adapter, the app builder, or the composition root", () => {
    expect.hasAssertions();
    const breaches = inLayer("inbound").flatMap((m) => importBreaches(m, ["domain", "application", "inbound"], true));
    expect(breaches).toStrictEqual([]);
  });

  it("outbound adapters import no inbound adapter, the app builder, or the composition root", () => {
    expect.hasAssertions();
    const breaches = inLayer("outbound").flatMap((m) => importBreaches(m, ["domain", "application", "outbound"], true));
    expect(breaches).toStrictEqual([]);
  });

  it("app.ts never imports an outbound adapter or the composition root", () => {
    expect.hasAssertions();
    const breaches = inLayer("app").flatMap((m) =>
      importBreaches(m, ["domain", "application", "inbound", "app"], true)
    );
    expect(breaches).toStrictEqual([]);
  });
});
