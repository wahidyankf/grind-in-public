import type { Pool } from "pg";

// The pool constructor is passed in, so a unit test can check the options without opening a connection.
export type PoolConstructor = new (options: { connectionString: string }) => Pool;

export function createPool(PoolClass: PoolConstructor, databaseUrl: string): Pool {
  return new PoolClass({ connectionString: databaseUrl });
}
