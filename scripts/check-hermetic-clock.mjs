// Keeps the hermetic unit-test rule of the former Biome grit plugin: a unit test reads no real clock, so new Date()
// with no argument is refused in the unit-test scopes. The scopes are the files of the .oxlintrc.json override that
// enables the rule. Run from the repository root; it reads tracked files only.
// The scan is oxlint's own parse through the no-clock-new-date rule, so a regex, a string, or JSX text cannot hide a call.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** The oxlint rule whose override in the root config names the unit-test scopes. */
const CLOCK_RULE = "wkf/no-clock-new-date";
const ROOT_CONFIG = path.join(import.meta.dirname, "..", ".oxlintrc.json");
/** A scope glob may use only these characters; anything else is refused rather than misread. */
const PLAIN_GLOB = /^[A-Za-z0-9_./*-]+$/u;
const ENABLED_SEVERITIES = new Set(["error", "warn"]);

const MESSAGE = "Hermetic unit test: new Date() with no arguments reads the real clock. Pass a fixed time.";
const DOUBLE_STAR = "**";
const DOUBLE_STAR_SLASH = "**/";
const REGEXP_SPECIAL = /[.+^${}()|[\]\\]/u;
const BACKSLASH = "\\";
const BLOCK_COMMENT_OPEN = "/*";
const BLOCK_COMMENT_CLOSE = "*/";
const ESCAPED_PAIR_LENGTH = 2;
const OXLINT = path.join(import.meta.dirname, "..", "node_modules", ".bin", "oxlint");
const CONFIG = path.join(import.meta.dirname, "hermetic-clock.oxlintrc.json");
const CLOCK_DIAGNOSTIC = /^(?<file>.+?):(?<line>\d+):\d+: .* \[Error\/wkf\(no-clock-new-date\)\]$/u;

/**
 * Converts a repository glob with ** and * into an anchored regular expression.
 * @param {string} glob
 * @returns {RegExp}
 */
export function globToRegExp(glob) {
  let out = "";
  let i = 0;
  while (i < glob.length) {
    if (glob.startsWith(DOUBLE_STAR_SLASH, i)) {
      out += "(?:.*/)?";
      i += DOUBLE_STAR_SLASH.length;
    } else if (glob.startsWith(DOUBLE_STAR, i)) {
      out += ".*";
      i += DOUBLE_STAR.length;
    } else if (glob.charAt(i) === "*") {
      out += "[^/]*";
      i += 1;
    } else {
      const ch = glob.charAt(i);
      out += REGEXP_SPECIAL.test(ch) ? BACKSLASH + ch : ch;
      i += 1;
    }
  }
  return new RegExp(`^${out}$`, "u");
}

/**
 * Reads JSON that may hold line and block comments. A comment marker inside a string is text, not a comment.
 * @param {string} text
 * @returns {unknown}
 */
export function parseJsonc(text) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const ch = text.charAt(i);
    if (ch === '"') {
      let j = i + 1;
      while (j < text.length && text.charAt(j) !== '"') {
        j += text.charAt(j) === BACKSLASH ? ESCAPED_PAIR_LENGTH : 1;
      }
      out += text.slice(i, j + 1);
      i = j + 1;
    } else if (text.startsWith("//", i)) {
      const end = text.indexOf("\n", i);
      i = end === -1 ? text.length : end;
    } else if (text.startsWith(BLOCK_COMMENT_OPEN, i)) {
      const end = text.indexOf(BLOCK_COMMENT_CLOSE, i + BLOCK_COMMENT_OPEN.length);
      if (end === -1) {
        throw new Error("unterminated block comment in .oxlintrc.json");
      }
      i = end + BLOCK_COMMENT_CLOSE.length;
    } else {
      out += ch;
      i += 1;
    }
  }
  return JSON.parse(out);
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} setting A rule setting: a severity, or an array whose first item is one.
 * @returns {boolean}
 */
function enablesRule(setting) {
  /** @type {unknown} */
  const severity = Array.isArray(setting) ? setting[0] : setting;
  return typeof severity === "string" && ENABLED_SEVERITIES.has(severity);
}

/**
 * Reads the clock scopes from the oxlint config: the files of every override that enables the clock rule.
 * Fails closed when no override enables the rule, or when a scope uses glob syntax this check cannot read.
 * @param {string} configText The text of the root .oxlintrc.json.
 * @returns {string[]} Repository-relative globs.
 */
export function hermeticScopesFrom(configText) {
  const config = parseJsonc(configText);
  const overrides = isRecord(config) && Array.isArray(config.overrides) ? config.overrides : [];
  /** @type {string[]} */
  const scopes = [];
  let enabled = false;
  for (const override of overrides) {
    if (!isRecord(override) || !isRecord(override.rules) || !enablesRule(override.rules[CLOCK_RULE])) {
      continue;
    }
    enabled = true;
    for (const glob of Array.isArray(override.files) ? override.files : []) {
      if (typeof glob !== "string" || !PLAIN_GLOB.test(glob)) {
        throw new Error(`unsupported scope in .oxlintrc.json: ${String(glob)}`);
      }
      scopes.push(glob);
    }
  }
  if (!enabled) {
    throw new Error(`no override in .oxlintrc.json enables ${CLOCK_RULE}`);
  }
  return scopes;
}

/**
 * @param {string[]} files Repository-relative tracked paths.
 * @param {string[]} globs The scopes.
 * @returns {string[]} The files that at least one scope selects; fails when none does.
 */
export function scopeFiles(files, globs) {
  const regexps = globs.map((glob) => globToRegExp(glob));
  const scoped = files.filter((file) => regexps.some((re) => re.test(file)));
  if (scoped.length === 0) {
    throw new Error(`hermetic clock scopes match no file: ${globs.join(", ")}`);
  }
  return scoped;
}

/**
 * Runs oxlint with only the clock rule over the paths, and maps each finding to its file and line numbers.
 * @param {string} cwd The directory the paths are relative to.
 * @param {string[]} paths
 * @returns {Map<string, number[]>}
 */
function clockReadsIn(cwd, paths) {
  /** @type {Map<string, number[]>} */
  const found = new Map();
  if (paths.length === 0) {
    return found;
  }
  const run = spawnSync(OXLINT, ["-c", CONFIG, "--format", "unix", ...paths], {
    cwd,
    encoding: "utf8",
    maxBuffer: 134_217_728,
  });
  const matches = run.stdout
    .split("\n")
    .map((line) => CLOCK_DIAGNOSTIC.exec(line)?.groups)
    .filter((groups) => groups !== undefined);
  if (run.error !== undefined || (run.status !== 0 && matches.length === 0)) {
    throw new Error(`oxlint could not run the clock rule (status ${run.status}): ${run.stderr || run.error?.message}`);
  }
  for (const { file = "", line = "" } of matches) {
    found.set(file, [...(found.get(file) ?? []), Number(line)]);
  }
  return found;
}

/**
 * Finds each zero-argument Date construction in a source text.
 * @param {string} source
 * @param {string} fileName The extension decides the grammar: a .tsx file keeps its JSX text out of the code.
 * @returns {number[]} One-based line numbers.
 */
export function findClockReads(source, fileName = "source.ts") {
  const dir = mkdtempSync(path.join(tmpdir(), "hermetic-clock-"));
  try {
    writeFileSync(path.join(dir, fileName), source);
    return clockReadsIn(dir, [fileName]).get(fileName) ?? [];
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
}

/**
 * @param {string[]} files Repository-relative tracked paths.
 * @param {string[]} scopes The clock scopes from hermeticScopesFrom.
 * @returns {{ file: string, line: number, message: string }[]}
 */
export function checkFiles(files, scopes) {
  const scoped = scopeFiles(files, scopes);
  const found = clockReadsIn(process.cwd(), scoped);
  const findings = [];
  for (const file of scoped) {
    for (const line of found.get(file) ?? []) {
      findings.push({ file, line, message: MESSAGE });
    }
  }
  return findings;
}

const isMain = process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;
if (isMain) {
  try {
    const scopes = hermeticScopesFrom(readFileSync(ROOT_CONFIG, "utf8"));
    const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8", maxBuffer: 134_217_728 })
      .split("\0")
      .filter((file) => file !== "");
    const findings = checkFiles(files, scopes);
    for (const f of findings) {
      process.stderr.write(`${f.file}:${f.line}: ${f.message}\n`);
    }
    if (findings.length > 0) {
      process.exitCode = 1;
    }
  } catch (error) {
    process.stderr.write(`hermetic-clock: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
