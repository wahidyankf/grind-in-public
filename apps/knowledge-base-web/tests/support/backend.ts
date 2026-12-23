import { type ChildProcess, spawn } from "node:child_process";
import { vi } from "vitest";

// Nx and pnpm exec run the tests from the project directory, which holds the backend entry and the Vite config.
const projectRoot = process.cwd();

export interface Backend {
  origin: string;
  close: () => Promise<void>;
}

async function stopChild(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null) {
    return;
  }
  return new Promise((resolve) => {
    child.once("exit", () => {
      resolve();
    });
    child.kill("SIGTERM");
  });
}

// Starts the real API app in its own process on a free loopback port. Each call gets an empty store.
export async function startBackend(): Promise<Backend> {
  const child = spawn(process.execPath, ["--import", "tsx", "tests/support/backend_server.ts"], {
    cwd: projectRoot,
    env: { PATH: process.env.PATH ?? "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  return new Promise<Backend>((resolve, reject) => {
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
      const listening = /LISTENING (?<origin>\S+)/u.exec(stdout);
      if (listening) {
        resolve({ close: async () => stopChild(child), origin: listening[1] });
      }
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("exit", (code) => {
      reject(new Error(`backend exited with ${code}: ${stderr}`));
    });
  });
}

// Points the web code's relative /api calls at the backend. The HTTP is real; no response is replaced.
// Returns the list of URLs the web code asked for, so a test can check that no request was sent.
export function pointFetchAt(origin: string): string[] {
  const realFetch = globalThis.fetch;
  const requested: string[] = [];
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" && input.startsWith("/") ? origin + input : input;
    requested.push(url instanceof Request ? url.url : String(url));
    return realFetch(url, init);
  });
  return requested;
}

// Creates an account on the running backend, as the Given steps need.
export async function createAccount(origin: string, email: string, password: string): Promise<void> {
  const response = await globalThis.fetch(`${origin}/api/auth/register`, {
    body: JSON.stringify({ email, password }),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  if (response.status !== 201) {
    throw new Error(`could not create the account: ${response.status}`);
  }
}
