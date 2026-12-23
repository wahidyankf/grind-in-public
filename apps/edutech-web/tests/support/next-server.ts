import { type ChildProcess, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    integrationBaseUrl: string;
  }
}

const appDir = fileURLToPath(new URL("../..", import.meta.url));
const readyTimeoutMs = 60_000;

// Asks the OS for an unused loopback port. The window between closing it and the server binding it is small.
async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      probe.close(() => {
        if (address === null || typeof address === "string") {
          reject(new Error("could not read a free loopback port"));
          return;
        }
        resolve(address.port);
      });
    });
  });
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// Waits for the health route, not just an open port, so tests start only when the app answers.
async function waitUntilReady(baseUrl: string, child: Readonly<ChildProcess>, output: () => string): Promise<void> {
  const deadline = Date.now() + readyTimeoutMs;
  let lastError = "no response yet";
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`next start exited with code ${child.exitCode}: ${output()}`);
    }
    try {
      const response = await fetch(new URL("/api/health", baseUrl));
      await response.text();
      if (response.ok) {
        return;
      }
      lastError = `health route answered ${response.status}`;
    } catch (error) {
      // The server is not listening yet. Keep polling until the deadline, then report the last error.
      lastError = error instanceof Error ? error.message : String(error);
    }
    await sleep(250);
  }
  throw new Error(`next start was not ready within ${readyTimeoutMs} ms: ${lastError}`);
}

async function stop(child: Readonly<ChildProcess>): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }
  return new Promise((resolve) => {
    const killTimer = setTimeout(() => {
      child.kill("SIGKILL");
    }, 5000);
    child.once("exit", () => {
      clearTimeout(killTimer);
      resolve();
    });
    child.kill("SIGTERM");
  });
}

export default async function setup(project: Readonly<TestProject>): Promise<() => Promise<void>> {
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const nextPackage = createRequire(import.meta.url).resolve("next/package.json");
  const nextBin = path.join(path.dirname(nextPackage), "dist/bin/next");

  let output = "";
  const keepOutput = (chunk: Readonly<Buffer>): void => {
    output = (output + chunk.toString()).slice(-4000);
  };
  const child = spawn(process.execPath, [nextBin, "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: appDir,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", keepOutput);
  child.stderr.on("data", keepOutput);

  try {
    await waitUntilReady(baseUrl, child, () => output);
  } catch (error) {
    await stop(child);
    throw error;
  }

  project.provide("integrationBaseUrl", baseUrl);
  return async () => stop(child);
}
