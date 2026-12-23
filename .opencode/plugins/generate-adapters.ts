// Generate this machine's agent adapters when OpenCode loads this project and when it creates a session here. The script
// bounds its own wait, reports its failure as one warning, and exits 0, so nothing here waits for it.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const script = fileURLToPath(new URL("../../scripts/generate-local-adapters.sh", import.meta.url));
const runFile = promisify(execFile);

interface Events {
  readonly subscribe: (filter: { readonly types: readonly string[] }) => AsyncIterable<unknown>;
}

function messageOf(failure: unknown): string {
  return failure instanceof Error ? failure.message : "";
}

function stderrOf(failure: unknown): string {
  return typeof failure === "object" && failure !== null && "stderr" in failure && typeof failure.stderr === "string"
    ? failure.stderr
    : "";
}

// Runs the generator once and returns its warning, or "" when it succeeded quietly.
async function generateWarning(): Promise<string> {
  try {
    const { stderr } = await runFile("bash", [script]);
    return stderr.trim();
  } catch (error: unknown) {
    return stderrOf(error).trim() || messageOf(error);
  }
}

async function generateAndReport(): Promise<void> {
  const warning = await generateWarning();
  if (warning) {
    console.warn(warning);
  }
}

async function watchForSessions(event: Events, onCreated: () => void): Promise<void> {
  try {
    for await (const _ of event.subscribe({ types: ["session.created"] })) {
      onCreated();
    }
  } catch (error: unknown) {
    console.warn(`warning: adapter generation stopped watching: ${String(error)}`);
  }
}

const plugin = {
  id: "generate-adapters",
  setup: async ({ event }: { readonly event: Events }): Promise<void> => {
    let running = false;
    const generate = (): void => {
      if (running) {
        return;
      }
      running = true;
      // The generator runs in the background, so setup never waits for it: the promise is deliberately not awaited.
      void (async () => {
        try {
          await generateAndReport();
        } finally {
          running = false;
        }
      })();
    };
    // OpenCode can create a project's first session before it loads the project's plugins, so loading generates too.
    generate();
    void watchForSessions(event, generate);
  },
};

export default plugin;
