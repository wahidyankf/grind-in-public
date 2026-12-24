import { type ChildProcess, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { DEFAULT_DATABASE_URL } from "../../src/config.js";
import { createPool } from "../../src/adapters/outbound/db.js";

// Tests use DATABASE_URL when it is set, so a local container can stand in for the compose default.
const { DATABASE_URL, PATH } = process.env;
export const databaseUrl = DATABASE_URL ?? DEFAULT_DATABASE_URL;
const projectRoot = fileURLToPath(new URL("../../", import.meta.url));

export function openPool(): Pool {
  return createPool(Pool, databaseUrl);
}

// Makes the Given step "no account exists for <email>" true before a scenario runs.
export async function removeAccount(pool: Pool, email: string): Promise<void> {
  await pool.query("delete from users where email = $1", [email]);
}

export interface ServerProcess {
  child: ChildProcess;
  stdout: () => string;
  stderr: () => string;
  exited: Promise<number | null>;
}

// Starts the real server entry in a child process. The child inherits only PATH and the given variables.
export function startServer(env: Record<string, string>): ServerProcess {
  const child = spawn(process.execPath, ["--import", "tsx", "src/main.ts"], {
    cwd: projectRoot,
    env: { PATH: PATH ?? "", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk: Buffer) => {
    stdout += chunk.toString();
  });
  child.stderr.on("data", (chunk: Buffer) => {
    stderr += chunk.toString();
  });
  const exited = new Promise<number | null>((resolve) => {
    child.on("exit", (code) => {
      resolve(code);
    });
  });
  return { child, exited, stderr: () => stderr, stdout: () => stdout };
}

// Polls the health route with a deadline. Fails at once if the server exits first.
export async function waitUntilHealthy(server: ServerProcess, port: number): Promise<void> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null) {
      throw new Error(`server exited with ${server.child.exitCode}: ${server.stderr()}`);
    }
    try {
      const response = await fetch(`http://localhost:${port}/api/health`);
      if (response.status === 200) {
        return;
      }
    } catch {
      // Not listening yet, so try again shortly.
    }
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 200);
    });
  }
  throw new Error(`server did not answer on port ${port}: ${server.stderr()}`);
}

export async function stopServer(server: ServerProcess): Promise<void> {
  server.child.kill("SIGTERM");
  await server.exited;
}
