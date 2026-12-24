// Pi's guard for this repository's protected paths. Every model tool call is judged by the repository's secret
// classification, scripts/agent-secret-guard.mjs, against .agents/agent-policy.json, and a call that cannot be judged is
// refused. It enforces no resource boundary: this repository tracks no compute guard. Adapted from the shared catalog
// (commit `3fc68b4`), whose extension asks a policy endpoint this repository does not have.
import { readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import nodePath from "node:path";
import { fileURLToPath } from "node:url";

/** @typedef {{ toolName: string, input: Record<string, unknown> }} ToolCall */

const HOME_PREFIX = "~/";
const guard = new URL("../../scripts/agent-secret-guard.mjs", import.meta.url);
// The spaces that Pi's tools read as a plain space.
const spaces = /[\u{A0}\u{2000}-\u{200A}\u{202F}\u{205F}\u{3000}]/gu;

// Opened rewrites a path as Pi's tools do before they open it, so the classification judges the same file.
/**
 * @param {string} path
 * @returns {string}
 */
function opened(path) {
  const plain = path.replaceAll(spaces, " ").replace(/^@/u, "");
  if (plain === "~" || plain.startsWith(HOME_PREFIX)) {
    return nodePath.join(homedir(), plain.slice(HOME_PREFIX.length));
  }
  return plain.startsWith("file://") ? fileURLToPath(plain) : plain;
}

// The arguments that Pi's own tools declare. A call to one of them that carries any other argument is refused, so the
// policy judges the same call that Pi runs.
const declared = new Map([
  ["read", ["path", "offset", "limit"]],
  ["write", ["path", "content"]],
  ["edit", ["path", "edits"]],
  ["bash", ["command", "timeout"]],
  ["powershell", ["command", "timeout"]],
  ["grep", ["pattern", "path", "glob", "ignoreCase", "literal", "context", "limit"]],
  ["find", ["pattern", "path", "limit"]],
  ["ls", ["path", "limit"]],
]);

// Refusal is why the extension itself refuses a call, or "". grep runs only without an including glob; a glob that
// starts with ! only excludes.
/**
 * @param {string} tool
 * @param {Record<string, unknown>} input
 * @returns {string}
 */
function refusal(tool, input) {
  const known = declared.get(tool);
  const extra = known ? Object.keys(input).filter((name) => !known.includes(name)) : [];
  if (extra.length > 0) {
    return (
      `Repository policy refuses arguments that Pi's ${tool} tool does not declare: ${extra.join(", ")}. ` +
      "Remove them."
    );
  }
  const { glob } = input;
  const excludes = glob === undefined || (typeof glob === "string" && (glob === "" || glob.startsWith("!")));
  return tool === "grep" && !excludes
    ? "Repository secret policy runs grep only without an including glob. " +
        "Narrow the search with path instead; a glob that starts with ! may exclude."
    : "";
}

// Judge resolves with why the repository classification refuses the call, or "" when it may run. The classification is
// loaded for each call, so that a missing or broken file refuses instead of leaving Pi without a guard.
/**
 * @param {string} text
 * @returns {unknown}
 */
const parseJson = (text) => JSON.parse(text);

/**
 * @param {string} cwd
 * @param {string} tool
 * @param {Record<string, unknown>} input
 * @returns {Promise<string>}
 */
async function judge(cwd, tool, input) {
  try {
    const { decide } = await import("../../scripts/agent-secret-guard.mjs");
    const root = realpathSync(fileURLToPath(new URL("../", guard)));
    const policy = parseJson(readFileSync(new URL("../.agents/agent-policy.json", guard), "utf8"));
    const judged = { ...input };
    if (typeof judged.path === "string") {
      judged.path = nodePath.resolve(cwd, opened(judged.path));
    }
    const name = tool === "bash" || tool === "powershell" ? "Bash" : tool;
    const result = decide({ tool_input: judged, tool_name: name }, policy, root);
    return result?.hookSpecificOutput.permissionDecisionReason ?? "";
  } catch {
    return "Repository secret policy could not judge this call; tool refused.";
  }
}

/**
 * @param {{ on: (name: string, handler: (event: ToolCall, ctx: { cwd: string }) => Promise<{ block: boolean, reason: string } | undefined>) => void }} pi
 */
export default function policyExtension(pi) {
  pi.on("tool_call", async (event, ctx) => {
    const reason = refusal(event.toolName, event.input) || (await judge(ctx.cwd, event.toolName, event.input));
    return reason ? { block: true, reason } : undefined;
  });
}
