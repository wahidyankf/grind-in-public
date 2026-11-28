import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { API_ORIGIN } from "./support/ports";

const REGISTER = `${API_ORIGIN}/api/auth/register`;
const PASSWORD = "correct horse battery";

// Each test uses its own address, so the shared database never holds a clash.
function freshEmail(): string {
  return `ada.${randomUUID()}@example.test`;
}

// @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering a new user returns 201 with the user
test("registering a new user returns 201 with the user", async ({
  request,
}) => {
  const local = randomUUID();

  const response = await request.post(REGISTER, {
    data: { email: `  Ada.${local}@Example.COM `, password: PASSWORD },
  });

  expect(response.status()).toBe(201);
  const body = await response.json();
  expect(body.id).toEqual(expect.any(String));
  expect(body.email).toBe(`ada.${local}@example.com`);
});

// @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering a taken email returns 409
test("registering a taken email returns 409", async ({ request }) => {
  const local = randomUUID();
  const first = await request.post(REGISTER, {
    data: { email: `ada.${local}@example.test`, password: PASSWORD },
  });
  expect(first.status()).toBe(201);

  const second = await request.post(REGISTER, {
    data: {
      email: `ADA.${local}@EXAMPLE.test`,
      password: "another long passphrase",
    },
  });

  expect(second.status()).toBe(409);
  expect(await second.json()).toEqual({
    message: "Email is already registered",
  });
});

for (const password of ["abcdefg", "a".repeat(65), "PASSWORD"]) {
  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering with a weak password returns 422
  test(`registering with a weak password of ${password.length} characters returns 422`, async ({
    request,
  }) => {
    const response = await request.post(REGISTER, {
      data: { email: freshEmail(), password },
    });

    expect(response.status()).toBe(422);
    expect(await response.json()).toEqual({
      message: "Password must be 8 to 64 characters and not a common password",
    });
  });
}

// @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering with a malformed email returns 422
test("registering with a malformed email returns 422", async ({ request }) => {
  const response = await request.post(REGISTER, {
    data: { email: "not-an-email", password: PASSWORD },
  });

  expect(response.status()).toBe(422);
  expect(await response.json()).toEqual({ message: "Invalid email" });
});

// @scenario specs/apps/knowledge-base/be/behaviours/register.feature: Registering with a body that misses fields returns 422
test("registering with a body that misses fields returns 422", async ({
  request,
}) => {
  const response = await request.post(REGISTER, {
    data: { email: freshEmail() },
  });

  expect(response.status()).toBe(422);
  expect(await response.json()).toEqual({ message: "Invalid request body" });
});

for (const password of ["Kd7pQ2mx", "Kd7pQ2mx".repeat(8)]) {
  // @scenario specs/apps/knowledge-base/be/behaviours/register.feature: A password of exactly 8 or 64 characters is accepted
  test(`accepts a password of ${password.length} characters`, async ({
    request,
  }) => {
    const response = await request.post(REGISTER, {
      data: { email: freshEmail(), password },
    });

    expect(response.status()).toBe(201);
  });
}
