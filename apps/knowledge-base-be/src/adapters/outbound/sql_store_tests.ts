import { describe, expect, it } from "vitest";
import { createSqlAuthStore } from "./sql_store.js";
import { createFakePool } from "../../../tests/doubles/fake_pool.js";

describe("SQL auth store", () => {
  it("inserts the user and returns its id and email", async () => {
    const fake = createFakePool({
      respond: () => [{ id: "user-1", email: "ada@example.com" }],
    });
    const store = createSqlAuthStore(fake.pool);
    expect(
      await store.createUser({
        email: "ada@example.com",
        passwordHash: "hash",
      }),
    ).toEqual({ id: "user-1", email: "ada@example.com" });
    expect(fake.statements).toEqual([
      {
        text: expect.stringContaining("insert into users"),
        values: ["ada@example.com", "hash"],
      },
    ]);
  });

  it("returns null when the email is already stored", async () => {
    const store = createSqlAuthStore(createFakePool().pool);
    expect(
      await store.createUser({
        email: "ada@example.com",
        passwordHash: "hash",
      }),
    ).toBeNull();
  });

  it("finds a user by email and maps its stored hash", async () => {
    const fake = createFakePool({
      respond: () => [
        { id: "user-1", email: "ada@example.com", password_hash: "hash" },
      ],
    });
    expect(
      await createSqlAuthStore(fake.pool).findUserByEmail("ada@example.com"),
    ).toEqual({ id: "user-1", email: "ada@example.com", passwordHash: "hash" });
    expect(fake.statements[0]?.values).toEqual(["ada@example.com"]);
  });

  it("returns null when no user has the email", async () => {
    const store = createSqlAuthStore(createFakePool().pool);
    expect(await store.findUserByEmail("nobody@example.com")).toBeNull();
  });
});
