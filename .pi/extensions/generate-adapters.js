// Generate this machine's agent adapters when a Pi session starts. The script reports its own failure as one warning
// and exits 0, and a session start never fails because of it.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../scripts/generate-local-adapters.sh", import.meta.url));

/**
 * @param {{ on: (name: string, handler: (event: unknown, ctx: { hasUI: boolean, ui: { notify: (message: string, level: string) => void } }) => Promise<void>) => void }} pi
 */
/** @returns {Promise<string>} */
function runAdapters() {
  return new Promise((resolve) => {
    execFile("bash", [script], { timeout: 120_000 }, (_error, _out, stderr) => resolve(stderr.trim()));
  });
}

/**
 * @param {{ on: (name: string, handler: (event: unknown, ctx: { hasUI: boolean, ui: { notify: (message: string, level: string) => void } }) => Promise<void>) => void }} pi
 */
export default function adapterExtension(pi) {
  pi.on("session_start", async (_event, ctx) => {
    const warning = await runAdapters();
    if (warning && ctx.hasUI) {
      ctx.ui.notify(warning, "warning");
    }
  });
}
