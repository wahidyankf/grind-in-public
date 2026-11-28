import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { API_ORIGIN } from "./support/ports";

const REGISTER = `${API_ORIGIN}/api/auth/register`;
const LOGIN = `${API_ORIGIN}/api/auth/login`;
const PASSWORD = "correct horse battery";

// @scenario specs/apps/knowledge-base/be/behaviours/login.feature: Logging in returns a bearer token, its lifetime and the user
test("logging in returns a bearer token, its lifetime and the user", async ({
  request,
}) => {
  // The backend under test runs with its default token lifetime, so the lifetime is 900 seconds.
  const email = `ada.${randomUUID()}@example.test`;
  await request.post(REGISTER, { data: { email, password: PASSWORD } });

  const response = await request.post(LOGIN, {
    data: { email, password: PASSWORD },
  });

  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.accessToken).toEqual(expect.any(String));
  expect(body.tokenType).toBe("bearer");
  expect(body.expiresIn).toBe(900);
  expect(body.user.id).toEqual(expect.any(String));
  expect(body.user.email).toBe(email);
});

for (const failure of [
  {
    label: "a wrong password",
    wrongEmail: false,
    password: "wrong password here",
  },
  { label: "an unknown email", wrongEmail: true, password: PASSWORD },
]) {
  // @scenario specs/apps/knowledge-base/be/behaviours/login.feature: Every login failure returns the same 401
  test(`every login failure returns the same 401, for ${failure.label}`, async ({
    request,
  }) => {
    const email = `ada.${randomUUID()}@example.test`;
    await request.post(REGISTER, { data: { email, password: PASSWORD } });
    const address = failure.wrongEmail
      ? `nobody.${randomUUID()}@example.test`
      : email;

    const response = await request.post(LOGIN, {
      data: { email: address, password: failure.password },
    });

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({
      message: "Invalid email or password",
    });
  });
}

// @scenario specs/apps/knowledge-base/be/behaviours/login.feature: Logging in with a body that misses fields returns 422
test("logging in with a body that misses fields returns 422", async ({
  request,
}) => {
  const response = await request.post(LOGIN, {
    data: { email: "ada@example.test" },
  });

  expect(response.status()).toBe(422);
  expect(await response.json()).toEqual({ message: "Invalid request body" });
});
