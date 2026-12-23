// This repository endpoint owns secret classification. Global transports never import this module.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import nodePath from "node:path";
import { pathToFileURL } from "node:url";

/**
 * @typedef {{ hookSpecificOutput: { hookEventName: string, permissionDecision: string, permissionDecisionReason: string } }} Denial
 */

/**
 * @typedef {{ protected_paths: string[], allowed_paths: string[] }} Policy
 */

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @returns {value is string[]}
 */
function isStringList(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/**
 * @param {unknown} value
 * @returns {value is Policy}
 */
function isPolicy(value) {
  return isRecord(value) && isStringList(value.protected_paths) && isStringList(value.allowed_paths);
}

/**
 * @param {string} reason
 * @returns {Denial}
 */
function deny(reason) {
  return {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: reason,
    },
  };
}

const SUBTREE_SUFFIX = "/**";
const ANY_DIRECTORY_PREFIX = "**/";
const ANY_PATH_PREFIX = "**";

/**
 * @param {string} glob
 * @returns {RegExp}
 */
function pattern(glob) {
  const directory = glob.endsWith(SUBTREE_SUFFIX);
  const source = directory ? glob.slice(0, -SUBTREE_SUFFIX.length) : glob;
  let result = "^";
  for (let i = 0; i < source.length; i++) {
    const ch = source.charAt(i);
    if (source.startsWith(ANY_DIRECTORY_PREFIX, i)) {
      result += "(?:.*/)?";
      i += ANY_DIRECTORY_PREFIX.length - 1;
    } else if (source.startsWith(ANY_PATH_PREFIX, i)) {
      result += ".*";
      i++;
    } else if (ch === "*") {
      result += "[^/]*";
    } else if (ch === "?") {
      result += "[^/]";
    } else {
      result += ch.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
    }
  }
  return new RegExp(`${result}${directory ? "(?:/.*)?" : ""}$`, "iu");
}

/**
 * @param {string} path
 * @returns {string}
 */
function physical(path) {
  let parent = path;
  while (!existsSync(parent)) {
    const next = nodePath.dirname(parent);
    if (next === parent) {
      return path;
    }
    parent = next;
  }
  return nodePath.resolve(realpathSync(parent), nodePath.relative(parent, path));
}

/**
 * @param {unknown} payload The hook invocation from the tool host.
 * @param {unknown} policy The repository secret policy.
 * @param {string} root The repository root.
 * @param {"namespace" | "dereference"} [effectKind] How a path becomes an effect.
 * @returns {Denial | undefined}
 */
export function decide(payload, policy, root, effectKind = "dereference") {
  if (!["namespace", "dereference"].includes(effectKind)) {
    return deny("Invalid repository effect kind; tool refused.");
  }
  if (!isRecord(payload) || !isRecord(payload.tool_input) || typeof payload.tool_name !== "string") {
    return deny("Invalid repository policy invocation; tool refused.");
  }
  if (!isPolicy(policy)) {
    return deny("Repository secret policy is invalid; tool refused.");
  }
  const input = payload.tool_input;
  const protectedPatterns = policy.protected_paths.map((glob) => pattern(glob));
  const subtreePatterns = policy.protected_paths.filter((glob) => glob.endsWith("/**")).map((glob) => pattern(glob));
  const filePatterns = policy.protected_paths.filter((glob) => !glob.endsWith("/**")).map((glob) => pattern(glob));
  const allowedPatterns = policy.allowed_paths.map((glob) => pattern(glob));
  /**
   * @param {string} path
   * @returns {boolean}
   */
  const blocked = (path) => {
    const workdir = input.workdir ?? root;
    // An absolute path ignores the working directory, as on base; a relative one has no base, so it is refused.
    if (typeof workdir !== "string" && !nodePath.isAbsolute(path)) {
      throw new TypeError("The working directory must be a string.");
    }
    const absolute = nodePath.resolve(typeof workdir === "string" ? workdir : root, path);
    // Only the endpoint may supply validated internal namespace effects. Raw native/CLI calls dereference.
    const effect =
      effectKind === "namespace"
        ? nodePath.resolve(physical(nodePath.dirname(absolute)), nodePath.basename(absolute))
        : physical(absolute);
    const candidates = [path, nodePath.relative(root, absolute), nodePath.relative(root, effect)];
    return candidates.some(
      (candidate) =>
        subtreePatterns.some((glob) => glob.test(candidate)) ||
        (filePatterns.some((glob) => glob.test(candidate)) && !allowedPatterns.some((glob) => glob.test(candidate)))
    );
  };
  if (input.include_ignored_files === true && protectedPatterns.length > 0) {
    return deny("Repository secret policy refuses searches that include ignored files.");
  }
  for (const path of [payload.requested_path, payload.target_path, input.file_path, input.path, input.relative_path]) {
    if (typeof path === "string" && blocked(path)) {
      return deny("Repository secret policy refuses this protected path.");
    }
  }
  if (payload.tool_name === "Bash") {
    const { command } = input;
    if (typeof command !== "string") {
      return deny("Invalid shell invocation; tool refused.");
    }
    // Metadata reveals filenames only. Chaining, redirection or substitution ends this carve-out.
    if (/^\s*(?:rtk\s+)?(?:\/[-\w/.]+\/)?git\s+(?:check-ignore|ls-files|status)\b[^\n;&|<>`$()]*$/u.test(command)) {
      return;
    }
    // Bounded literal reference guard, including quoted snippets and assignments. It is not a shell AST.
    const text = command.replaceAll(/["']/gu, "");
    const tokens = text.split(/[\s;|&()=<>`,]+/u).filter(Boolean);
    if (tokens.some((token) => blocked(token))) {
      return deny("Repository secret policy refuses shell references to protected paths.");
    }
  }
}

const [, entry] = process.argv;
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  /** @type {Denial | undefined} */
  let result;
  try {
    const root = realpathSync(nodePath.resolve(nodePath.dirname(entry), ".."));
    result = decide(
      JSON.parse(readFileSync(0, "utf8")),
      JSON.parse(readFileSync(nodePath.resolve(root, ".agents/agent-policy.json"), "utf8")),
      root
    );
  } catch {
    result = deny("Repository secret policy could not be loaded; tool refused.");
  }
  if (result) {
    process.stdout.write(`${JSON.stringify(result)}\n`);
  }
}
