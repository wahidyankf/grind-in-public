/** @vitest-environment node */
// Layer boundaries for the edutech-web domain. Biome bans names; this test allow-lists them. Every domain module is
// read as text at run time, so a new file is always seen. Each import is resolved to the file it names, and the
// domain may name only domain files. The file-system read is the one exception to the hermetic rule, waived in biome.json.
import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const DOMAIN = fileURLToPath(new URL("./", import.meta.url));

const modules = readdirSync(DOMAIN, { encoding: "utf8", recursive: true })
  .map((file) => file.split(sep).join("/"))
  .filter((file) => file.endsWith(".ts") && !file.endsWith("_tests.ts"));

const SPECIFIER =
  /\bfrom\s*["']([^"']+)["']|^\s*import\s*["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)|\brequire\s*\(\s*["']([^"']+)["']\s*\)/gm;

function importBreaches(file: string, source: string): string[] {
  const breaches: string[] = [];
  for (const match of source.matchAll(SPECIFIER)) {
    const specifier = match[1] ?? match[2] ?? match[3] ?? match[4] ?? "";
    if (!specifier.startsWith(".")) {
      breaches.push(`${file} imports the package ${specifier}`);
      continue;
    }
    const target = new URL(specifier, `file:///domain/${file}`);
    if (!target.pathname.startsWith("/domain/"))
      breaches.push(`${file} imports ${specifier}`);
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
