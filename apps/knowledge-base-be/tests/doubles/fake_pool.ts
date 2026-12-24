import type { Pool } from "pg";
import type { PoolConstructor } from "../../src/adapters/outbound/db.js";

export type FakeRow = Record<string, unknown>;
export interface FakeStatement {
  text: string;
  values: unknown[];
}
export interface FakePoolOptions {
  // Returns the rows for a statement. A function that throws fails that statement, as a database error would.
  respond?: (text: string, values: unknown[]) => FakeRow[];
}
export interface FakePool {
  pool: Pool;
  statements: FakeStatement[];
  log: { released: number; ended: boolean };
}

// Stands in for pg's Pool. It records every statement, including those sent through a checked-out client.
export function createFakePool(options: FakePoolOptions = {}): FakePool {
  const statements: FakeStatement[] = [];
  const log = { ended: false, released: 0 };
  const query = async (text: string, values: unknown[] = []): Promise<{ rows: unknown[] }> => {
    statements.push({ text, values });
    return { rows: options.respond?.(text, values) ?? [] };
  };
  const client = {
    query,
    release: () => {
      log.released += 1;
    },
  };
  const pool = {
    connect: async () => client,
    end: async () => {
      log.ended = true;
    },
    query,
  };
  return { log, pool: pool as unknown as Pool, statements };
}

// Stands in for the pg Pool class. It records the options it is built with and hands back the given pool.
export function createFakePoolConstructor(pool: Pool): {
  poolConstructor: PoolConstructor;
  options: { connectionString: string }[];
} {
  const options: { connectionString: string }[] = [];
  class FakePoolConstructor {
    public constructor(received: { connectionString: string }) {
      options.push(received);
      // The instance carries the same query, connect and end functions as the given pool.
      Object.assign(this, pool);
    }
  }
  return {
    options,
    poolConstructor: FakePoolConstructor as unknown as PoolConstructor,
  };
}
