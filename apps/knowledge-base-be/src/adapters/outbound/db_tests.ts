import { describe, expect, it } from "vitest";
import { createPool } from "./db.js";
import {
  createFakePool,
  createFakePoolConstructor,
} from "../../../tests/doubles/fake_pool.js";

describe("createPool", () => {
  it("builds the pool from the database address it is given", () => {
    const fake = createFakePool();
    const fakeConstructor = createFakePoolConstructor(fake.pool);
    const pool = createPool(
      fakeConstructor.poolConstructor,
      "postgresql://example/db",
    );
    expect(pool.query).toBe(fake.pool.query);
    expect(fakeConstructor.options).toEqual([
      { connectionString: "postgresql://example/db" },
    ]);
  });
});
