// Keeps the hermetic unit-test rule of the former Biome grit plugin: a unit test reads no real clock, so new Date()
// with no argument is refused in the unit-test scopes. Run from the repository root; it reads tracked files only.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

/** Unit-test scopes: the paths the Biome plugin covered. */
export const HERMETIC_SCOPES = [
  "apps/knowledge-base-be/src/**/*_tests.ts",
  "apps/knowledge-base-be/tests/doubles/**/*.ts",
  "apps/edutech-web/app/**/*_tests.ts",
  "apps/edutech-web/app/**/*_tests.tsx",
  "apps/edutech-web/domain/**/*_tests.ts",
  "apps/edutech-web/tests/doubles/**/*.ts",
];

const MESSAGE = "Hermetic unit test: new Date() with no arguments reads the real clock. Pass a fixed time.";
const DOUBLE_STAR = "**";
const DOUBLE_STAR_SLASH = "**/";
const LINE_OPEN = "//";
const BLOCK_OPEN = "/*";
const BLOCK_CLOSE = "*/";
const BACKTICK = "`";
const BACKSLASH = "\\";
const ESCAPE_LENGTH = 2;
const BLANK = " ";
const NEWLINE = "\n";
const DOLLAR_CODE_POINT = 36;
const DOLLAR = String.fromCodePoint(DOLLAR_CODE_POINT);
const SUBSTITUTION_OPEN = `${DOLLAR}{`;
const REGEXP_SPECIAL = /[.+^${}()|[\]\\]/u;
const CLOCK_READ = /\bnew\s+Date\s*\(\s*\)/gu;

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
 * @param {string} text
 * @returns {string} The same text with every character except line breaks replaced by a space.
 */
function blank(text) {
  return text.replaceAll(/[^\n]/gu, BLANK);
}

/**
 * @typedef {{ text: string, next: number }} Scan
 */

/**
 * @param {string} source
 * @param {number} start
 * @returns {Scan}
 */
function skipLineComment(source, start) {
  const found = source.indexOf(NEWLINE, start);
  const end = found === -1 ? source.length : found;
  return { next: end, text: blank(source.slice(start, end)) };
}

/**
 * @param {string} source
 * @param {number} start
 * @returns {Scan}
 */
function skipBlockComment(source, start) {
  const close = source.indexOf(BLOCK_CLOSE, start + BLOCK_OPEN.length);
  const next = close === -1 ? source.length : close + BLOCK_CLOSE.length;
  return { next, text: blank(source.slice(start, next)) };
}

/**
 * Copies a substitution's code, from its opening brace to the matching closing brace.
 * @param {string} source
 * @param {number} start The index of the dollar sign.
 * @returns {Scan}
 */
function skipSubstitution(source, start) {
  let out = DOLLAR;
  let depth = 0;
  let i = start + 1;
  while (i < source.length) {
    const c = source.charAt(i);
    out += c;
    i += 1;
    if (c === "{") {
      depth += 1;
    } else if (c === "}") {
      depth -= 1;
      if (depth === 0) {
        break;
      }
    }
  }
  return { next: i, text: out };
}

/**
 * @param {string} source
 * @param {number} start
 * @returns {Scan}
 */
function skipTemplate(source, start) {
  let out = BACKTICK;
  let i = start + 1;
  while (i < source.length && source.charAt(i) !== BACKTICK) {
    if (source.charAt(i) === BACKSLASH) {
      out += blank(source.slice(i, i + ESCAPE_LENGTH));
      i += ESCAPE_LENGTH;
    } else if (source.startsWith(SUBSTITUTION_OPEN, i)) {
      const code = skipSubstitution(source, i);
      out += code.text;
      i = code.next;
    } else {
      out += blank(source.charAt(i));
      i += 1;
    }
  }
  if (i < source.length) {
    out += BACKTICK;
    i += 1;
  }
  return { next: i, text: out };
}

/**
 * @param {string} source
 * @param {number} start
 * @returns {Scan}
 */
function skipQuoted(source, start) {
  const quote = source.charAt(start);
  let out = quote;
  let i = start + 1;
  while (i < source.length && source.charAt(i) !== quote) {
    const width = source.charAt(i) === BACKSLASH ? ESCAPE_LENGTH : 1;
    out += blank(source.slice(i, i + width));
    i += width;
  }
  if (i < source.length) {
    out += quote;
    i += 1;
  }
  return { next: i, text: out };
}

/**
 * @param {string} source
 * @param {number} i
 * @returns {Scan}
 */
function scanOne(source, i) {
  const two = source.slice(i, i + ESCAPE_LENGTH);
  const c = source.charAt(i);
  if (two === LINE_OPEN) {
    return skipLineComment(source, i);
  }
  if (two === BLOCK_OPEN) {
    return skipBlockComment(source, i);
  }
  if (c === '"' || c === "'") {
    return skipQuoted(source, i);
  }
  if (c === BACKTICK) {
    return skipTemplate(source, i);
  }
  return { next: i + 1, text: c };
}

/**
 * Blanks out comments and string contents, keeping line breaks, so that a match in code cannot come from prose or from
 * a string. Template substitutions stay code.
 * @param {string} source
 * @returns {string}
 */
export function blankNonCode(source) {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const step = scanOne(source, i);
    out += step.text;
    i = step.next;
  }
  return out;
}

/**
 * Finds each zero-argument Date construction in a source text.
 * @param {string} source
 * @returns {number[]} One-based line numbers.
 */
export function findClockReads(source) {
  const blanked = blankNonCode(source);
  return [...blanked.matchAll(CLOCK_READ)].map((match) => blanked.slice(0, match.index).split(NEWLINE).length);
}

/**
 * @param {string[]} files Repository-relative tracked paths.
 * @returns {{ file: string, line: number, message: string }[]}
 */
export function checkFiles(files) {
  const regexps = HERMETIC_SCOPES.map((glob) => globToRegExp(glob));
  const findings = [];
  for (const file of files) {
    if (!regexps.some((re) => re.test(file))) {
      continue;
    }
    for (const line of findClockReads(readFileSync(file, "utf8"))) {
      findings.push({ file, line, message: MESSAGE });
    }
  }
  return findings;
}

const isMain = process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename;
if (isMain) {
  const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8", maxBuffer: 134_217_728 })
    .split("\0")
    .filter((file) => file !== "");
  const findings = checkFiles(files);
  for (const f of findings) {
    process.stderr.write(`${f.file}:${f.line}: ${f.message}\n`);
  }
  if (findings.length > 0) {
    process.exitCode = 1;
  }
}
