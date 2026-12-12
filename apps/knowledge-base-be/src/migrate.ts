import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { type Environment, buildConfig } from "./config.js";
import { type PoolConstructor, createPool } from "./adapters/outbound/db.js";
import { runIfEntry } from "./entry.js";

// The file system is a port, so unit tests can supply migration files from memory.
export type FileSystem = {
  readdir(directory: string): Promise<string[]>;
  readFile(path: string, encoding: "utf8"): Promise<string>;
};

export type MigrationSource = {
  list(): Promise<string[]>;
  read(name: string): Promise<string>;
};

export function createMigrationSource(
  directory: string,
  fs: FileSystem,
): MigrationSource {
  return {
    async list() {
      return (await fs.readdir(directory))
        .filter((file) => file.endsWith(".sql"))
        .sort();
    },
    read(name) {
      return fs.readFile(join(directory, name), "utf8");
    },
  };
}

// Applies each pending migration once, in filename order, each in its own transaction.
// Only the "-- Up Migration" part runs. The "-- Down Migration" part is kept for manual rollback.
export async function migrate(
  pool: Pool,
  source: MigrationSource,
): Promise<string[]> {
  await pool.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const applied = await pool.query<{ name: string }>(
    "select name from schema_migrations",
  );
  const appliedNames = new Set(applied.rows.map((row) => row.name));

  const ran: string[] = [];
  for (const file of await source.list()) {
    if (appliedNames.has(file)) {
      continue;
    }
    const sql = await source.read(file);
    // split always returns at least one element, so the empty default never applies.
    const [upSql = ""] = sql.split("-- Down Migration");
    const up = upSql.replace("-- Up Migration", "");
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query(up);
      await client.query("insert into schema_migrations (name) values ($1)", [
        file,
      ]);
      await client.query("commit");
      ran.push(file);
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }
  return ran;
}

export type MigrationPorts = {
  poolConstructor: PoolConstructor;
  source: MigrationSource;
  write: (text: string) => void;
};

// Runs the pending migrations against the database address in the environment it is given.
export async function runMigrations(
  env: Environment,
  ports: MigrationPorts,
): Promise<string[]> {
  const config = buildConfig(env);
  const pool = createPool(ports.poolConstructor, config.databaseUrl);
  try {
    const ran = await migrate(pool, ports.source);
    ports.write(
      ran.length > 0 ? `Applied: ${ran.join(", ")}\n` : "No new migrations.\n",
    );
    return ran;
  } finally {
    await pool.end();
  }
}

const migrationsDir = fileURLToPath(new URL("../migrations/", import.meta.url));

// Runs only when this file is started directly, for example by `npm run db:migrate`.
await runIfEntry(process.argv[1], import.meta.url, runMigrations, process.env, {
  poolConstructor: Pool,
  source: createMigrationSource(migrationsDir, { readdir, readFile }),
  write: process.stdout.write.bind(process.stdout),
});
