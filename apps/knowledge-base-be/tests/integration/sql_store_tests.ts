import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createSqlAuthStore } from "../../src/adapters/outbound/sql_store.js";
import { openPool } from "./support.js";

// Needs Postgres with migrations applied (pnpm exec nx run knowledge-base-be:db:migrate).
const pool = openPool();
const store = createSqlAuthStore(pool);

afterAll(async () => {
  await pool.end();
});

describe("SQL auth store", () => {
  it("stores a user and finds it by email", async () => {
    expect.hasAssertions();
    const email = `user-${randomUUID()}@example.test`;
    const created = await store.createUser({ email, passwordHash: "hash" });
    expect(created?.email).toBe(email);

    const found = await store.findUserByEmail(email);
    expect(found?.passwordHash).toBe("hash");
  });

  it("returns null when the email is already stored", async () => {
    expect.hasAssertions();
    const email = `user-${randomUUID()}@example.test`;
    await store.createUser({ email, passwordHash: "hash" });
    await expect(store.createUser({ email, passwordHash: "other" })).resolves.toBeNull();
  });
});
