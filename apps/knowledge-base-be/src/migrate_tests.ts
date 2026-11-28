import { describe, expect, it } from "vitest";
import { createMigrationSource, migrate, runMigrations } from "./migrate.js";
import { createFakeFileSystem } from "../tests/doubles/fake_fs.js";
import {
  createFakePool,
  createFakePoolConstructor,
} from "../tests/doubles/fake_pool.js";

const MIGRATIONS = {
  "002_add-name.sql":
    "-- Up Migration\nalter table users add column name text;\n\n-- Down Migration\nalter table users drop column name;\n",
  "001_create-users.sql":
    "-- Up Migration\ncreate table users (id uuid primary key);\n\n-- Down Migration\ndrop table users;\n",
  "README.md": "Not a migration.",
};
const SOURCE = createMigrationSource(
  "/migrations",
  createFakeFileSystem(MIGRATIONS),
);

// Answers the applied-migrations query with the given names and every other statement with no rows.
function appliedNames(names: string[]) {
  return (text: string) =>
    text.startsWith("select name") ? names.map((name) => ({ name })) : [];
}

describe("migrate", () => {
  it("applies pending migrations in filename order, each in a transaction", async () => {
    const fake = createFakePool({ respond: appliedNames([]) });
    const ran = await migrate(fake.pool, SOURCE);
    expect(ran).toEqual(["001_create-users.sql", "002_add-name.sql"]);
    const recorded = fake.statements
      .filter((statement) => statement.text.startsWith("insert"))
      .map((statement) => statement.values);
    expect(recorded).toEqual([["001_create-users.sql"], ["002_add-name.sql"]]);
    expect(fake.statements.filter((s) => s.text === "commit")).toHaveLength(2);
    expect(fake.log.released).toBe(2);
  });

  it("skips migrations that are already recorded", async () => {
    const fake = createFakePool({
      respond: appliedNames(["001_create-users.sql"]),
    });
    expect(await migrate(fake.pool, SOURCE)).toEqual(["002_add-name.sql"]);
    expect(
      fake.statements.some((s) => s.text.includes("create table users")),
    ).toBe(false);
  });

  it("runs only the up part of each migration file", async () => {
    const fake = createFakePool({ respond: appliedNames([]) });
    await migrate(fake.pool, SOURCE);
    expect(fake.statements.some((s) => s.text.includes("drop"))).toBe(false);
  });

  it("rolls back a failing migration and passes its error on", async () => {
    const fake = createFakePool({
      respond: (text) => {
        if (text.includes("add column")) {
          throw new Error("column already exists");
        }
        return appliedNames([])(text);
      },
    });
    await expect(migrate(fake.pool, SOURCE)).rejects.toThrow(
      "column already exists",
    );
    expect(fake.statements.some((s) => s.text === "rollback")).toBe(true);
    expect(fake.statements.filter((s) => s.text === "commit")).toHaveLength(1);
    expect(fake.log.released).toBe(2);
  });
});

describe("createMigrationSource", () => {
  it("lists only .sql files in filename order and reads each one", async () => {
    expect(await SOURCE.list()).toEqual([
      "001_create-users.sql",
      "002_add-name.sql",
    ]);
    expect(await SOURCE.read("001_create-users.sql")).toContain(
      "create table users",
    );
  });
});

describe("runMigrations", () => {
  it("reads the database address from the environment and reports what ran", async () => {
    const fake = createFakePool({ respond: appliedNames([]) });
    const fakeConstructor = createFakePoolConstructor(fake.pool);
    const written: string[] = [];
    const ran = await runMigrations(
      { DATABASE_URL: "postgresql://example/db" },
      {
        poolConstructor: fakeConstructor.poolConstructor,
        source: SOURCE,
        write: (text) => {
          written.push(text);
        },
      },
    );
    expect(ran).toEqual(["001_create-users.sql", "002_add-name.sql"]);
    expect(fakeConstructor.options).toEqual([
      { connectionString: "postgresql://example/db" },
    ]);
    expect(written).toEqual([
      "Applied: 001_create-users.sql, 002_add-name.sql\n",
    ]);
    expect(fake.log.ended).toBe(true);
  });

  it("reports when nothing is left to apply", async () => {
    const fake = createFakePool({
      respond: appliedNames(["001_create-users.sql", "002_add-name.sql"]),
    });
    const written: string[] = [];
    await runMigrations(
      {},
      {
        poolConstructor: createFakePoolConstructor(fake.pool).poolConstructor,
        source: SOURCE,
        write: (text) => {
          written.push(text);
        },
      },
    );
    expect(written).toEqual(["No new migrations.\n"]);
  });
});
