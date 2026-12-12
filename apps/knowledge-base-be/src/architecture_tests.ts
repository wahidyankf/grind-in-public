// Layer boundaries for knowledge-base-be. Biome bans names; this test allow-lists them. Every production module is
// read as text, each import specifier is resolved to the file it names, and that file's layer decides the answer.
// The source tree is read at run time, so a new module is always seen. This is the one unit test that reads the file
// system: biome.json waives the hermetic file-system ban for this file only.
import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = fileURLToPath(new URL("./", import.meta.url));

const sources: Record<string, string> = Object.fromEntries(
  readdirSync(SRC, { encoding: "utf8", recursive: true })
    .map((file) => file.split(sep).join("/"))
    .filter((file) => file.endsWith(".ts"))
    .map((file) => [file, readFileSync(join(SRC, file), "utf8")]),
);

type Layer =
  | "domain"
  | "application"
  | "inbound"
  | "outbound"
  | "app"
  | "composition"
  | "other";

type Module = { path: string; source: string; layer: Layer };

function layerOf(path: string): Layer {
  if (path.startsWith("domain/")) return "domain";
  if (path.startsWith("application/")) return "application";
  if (path.startsWith("adapters/inbound/")) return "inbound";
  if (path.startsWith("adapters/outbound/")) return "outbound";
  if (path === "app.ts") return "app";
  if (["main.ts", "config.ts", "entry.ts", "migrate.ts"].includes(path))
    return "composition";
  return "other";
}

// Covers import, export from, side-effect import, dynamic import, and require, across line breaks.
const SPECIFIER =
  /\bfrom\s*["']([^"']+)["']|^\s*import\s*["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)|\brequire\s*\(\s*["']([^"']+)["']\s*\)/gm;

function specifiersOf(source: string): string[] {
  return [...source.matchAll(SPECIFIER)].map(
    (m) => m[1] ?? m[2] ?? m[3] ?? m[4] ?? "",
  );
}

// The path under src that a relative specifier names, such as "adapters/outbound/db.js".
function targetOf(from: string, specifier: string): string {
  return new URL(specifier, `file:///src/${from}`).pathname.slice(
    "/src/".length,
  );
}

const production: Module[] = Object.entries(sources)
  .map(([path, source]) => ({ path, source, layer: layerOf(path) }))
  .filter((m) => !m.path.endsWith("_tests.ts"));

const inLayer = (layer: Layer): Module[] =>
  production.filter((m) => m.layer === layer);

// Lists each import that leaves the allowed layers, and each package import when packages are not allowed.
function importBreaches(
  m: Module,
  allowed: readonly Layer[],
  allowPackages: boolean,
): string[] {
  const breaches: string[] = [];
  for (const specifier of specifiersOf(m.source)) {
    if (!specifier.startsWith(".")) {
      if (!allowPackages)
        breaches.push(`${m.path} imports the package ${specifier}`);
      continue;
    }
    const target = layerOf(targetOf(m.path, specifier));
    if (!allowed.includes(target))
      breaches.push(`${m.path} imports ${specifier} (${target})`);
  }
  return breaches;
}

function ambientBreaches(m: Module): string[] {
  const breaches: string[] = [];
  if (/\bprocess\b/.test(m.source)) breaches.push(`${m.path} reads process`);
  if (/\brequire\b/.test(m.source)) breaches.push(`${m.path} uses require`);
  return breaches;
}

describe("layer boundaries", () => {
  it("reads every layer, so the rules below cannot pass vacuously", () => {
    for (const layer of [
      "domain",
      "application",
      "inbound",
      "outbound",
    ] as const) {
      expect(inLayer(layer).length, layer).toBeGreaterThan(0);
    }
    expect(production.some((m) => m.layer === "app")).toBe(true);
  });

  it("domain and application import only their own layers, and no package", () => {
    const breaches = [
      ...inLayer("domain").flatMap((m) => importBreaches(m, ["domain"], false)),
      ...inLayer("application").flatMap((m) =>
        importBreaches(m, ["domain", "application"], false),
      ),
    ];
    expect(breaches).toEqual([]);
  });

  it("domain and application never read process or call require", () => {
    const breaches = [...inLayer("domain"), ...inLayer("application")].flatMap(
      ambientBreaches,
    );
    expect(breaches).toEqual([]);
  });

  it("inbound adapters import no outbound adapter, the app builder, or the composition root", () => {
    const breaches = inLayer("inbound").flatMap((m) =>
      importBreaches(m, ["domain", "application", "inbound"], true),
    );
    expect(breaches).toEqual([]);
  });

  it("outbound adapters import no inbound adapter, the app builder, or the composition root", () => {
    const breaches = inLayer("outbound").flatMap((m) =>
      importBreaches(m, ["domain", "application", "outbound"], true),
    );
    expect(breaches).toEqual([]);
  });

  it("app.ts never imports an outbound adapter or the composition root", () => {
    const breaches = inLayer("app").flatMap((m) =>
      importBreaches(m, ["domain", "application", "inbound", "app"], true),
    );
    expect(breaches).toEqual([]);
  });
});
