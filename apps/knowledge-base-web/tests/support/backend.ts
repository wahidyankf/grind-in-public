import { spawn, type ChildProcess } from "node:child_process";
import { vi } from "vitest";

// Nx and npx run the tests from the project directory, which holds the backend entry and the Vite config.
const projectRoot = process.cwd();

export type Backend = { origin: string; close: () => Promise<void> };

// Starts the real API app in its own process on a free loopback port. Each call gets an empty store.
export function startBackend(): Promise<Backend> {
  const child = spawn(
    process.execPath,
    ["--import", "tsx", "tests/support/backend_server.ts"],
    {
      cwd: projectRoot,
      env: { PATH: process.env.PATH ?? "" },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  return new Promise((resolve, reject) => {
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
      const listening = /LISTENING (\S+)/.exec(stdout);
      if (listening) {
        resolve({ origin: listening[1], close: () => stopChild(child) });
      }
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("exit", (code) => {
      reject(new Error(`backend exited with ${code}: ${stderr}`));
    });
  });
}

function stopChild(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    child.once("exit", () => resolve());
    child.kill("SIGTERM");
  });
}

// Points the web code's relative /api calls at the backend. The HTTP is real; no response is replaced.
// Returns the list of URLs the web code asked for, so a test can check that no request was sent.
export function pointFetchAt(origin: string): string[] {
  const realFetch = globalThis.fetch;
  const requested: string[] = [];
  vi.stubGlobal(
    "fetch",
    (input: string | URL | Request, init?: RequestInit) => {
      const url =
        typeof input === "string" && input.startsWith("/")
          ? origin + input
          : input;
      requested.push(String(url));
      return realFetch(url, init);
    },
  );
  return requested;
}

// Creates an account on the running backend, as the Given steps need.
export async function createAccount(
  origin: string,
  email: string,
  password: string,
) {
  const response = await globalThis.fetch(`${origin}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (response.status !== 201) {
    throw new Error(`could not create the account: ${response.status}`);
  }
}
