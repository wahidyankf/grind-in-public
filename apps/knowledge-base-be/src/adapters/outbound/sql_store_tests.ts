import { describe, expect, it } from "vitest";
import { createSqlAuthStore } from "./sql_store.js";
import { createFakePool } from "../../../tests/doubles/fake_pool.js";

describe("SQL auth store", () => {
  it("inserts the user and returns its id and email", async () => {
    expect.hasAssertions();
    const fake = createFakePool({
      respond: () => [{ email: "ada@example.com", id: "user-1" }],
    });
    const store = createSqlAuthStore(fake.pool);
    await expect(
      store.createUser({
        email: "ada@example.com",
        passwordHash: "hash",
      })
    ).resolves.toStrictEqual({ email: "ada@example.com", id: "user-1" });
    expect(fake.statements).toStrictEqual([
      {
        text: expect.stringContaining("insert into users"),
        values: ["ada@example.com", "hash"],
      },
    ]);
  });

  it("returns null when the email is already stored", async () => {
    expect.hasAssertions();
    const store = createSqlAuthStore(createFakePool().pool);
    await expect(
      store.createUser({
        email: "ada@example.com",
        passwordHash: "hash",
      })
    ).resolves.toBeNull();
  });

  it("finds a user by email and maps its stored hash", async () => {
    expect.hasAssertions();
    const fake = createFakePool({
      respond: () => [{ email: "ada@example.com", id: "user-1", password_hash: "hash" }],
    });
    await expect(createSqlAuthStore(fake.pool).findUserByEmail("ada@example.com")).resolves.toStrictEqual({
      email: "ada@example.com",
      id: "user-1",
      passwordHash: "hash",
    });
    expect(fake.statements[0]?.values).toStrictEqual(["ada@example.com"]);
  });

  it("returns null when no user has the email", async () => {
    expect.hasAssertions();
    const store = createSqlAuthStore(createFakePool().pool);
    await expect(store.findUserByEmail("nobody@example.com")).resolves.toBeNull();
  });
});
