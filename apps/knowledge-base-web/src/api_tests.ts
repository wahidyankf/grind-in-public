import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, loginUser, registerUser } from "./api";
import { stubFetchJson } from "../tests/support/fetch_double";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("registerUser", () => {
  it("posts JSON to the register route and returns the user", async () => {
    expect.hasAssertions();
    const fetchMock = stubFetchJson(201, {
      email: "user@example.com",
      id: "1",
    });

    const user = await registerUser("user@example.com", "correct horse");

    expect(user).toStrictEqual({ email: "user@example.com", id: "1" });
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/register", {
      body: JSON.stringify({
        email: "user@example.com",
        password: "correct horse",
      }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
  });

  it("throws an ApiError with the server message on failure", async () => {
    expect.hasAssertions();
    stubFetchJson(409, { message: "Email is already registered" });

    const error = await registerUser("user@example.com", "correct horse").catch((error_: unknown) => error_);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: "Email is already registered", status: 409 });
  });
});

describe("loginUser", () => {
  it("returns the access token and user", async () => {
    expect.hasAssertions();
    stubFetchJson(200, {
      accessToken: "token",
      expiresIn: 900,
      tokenType: "bearer",
      user: { email: "user@example.com", id: "1" },
    });

    const session = await loginUser("user@example.com", "correct horse");

    expect(session.accessToken).toBe("token");
    expect(session.user.email).toBe("user@example.com");
  });

  it("throws an ApiError when a success body does not match the login shape", async () => {
    expect.hasAssertions();
    stubFetchJson(200, { accessToken: "token" });

    const error = await loginUser("user@example.com", "correct horse").catch((error_: unknown) => error_);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: "Unexpected response from the server", status: 200 });
  });
});

async function messageFor(response: Response): Promise<string> {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
  const error = await loginUser("user@example.com", "wrong").catch((error_: unknown) => error_);
  if (!(error instanceof ApiError)) {
    throw new TypeError("expected an ApiError");
  }
  return error.message;
}

describe("error messages", () => {
  // Each failure body that carries no usable message falls back to the generic text.

  it("uses the generic text when the failure body is not JSON", async () => {
    expect.hasAssertions();
    await expect(messageFor(new Response("upstream down", { status: 502 }))).resolves.toBe("Request failed");
  });

  it.each([
    ["null", null],
    ["a number", 5],
    ["an object without a message", { error: "nope" }],
    ["a message that is not text", { message: 42 }],
  ])("uses the generic text when the failure body is %s", async (_label, body) => {
    expect.hasAssertions();
    await expect(
      messageFor(
        Response.json(body, {
          headers: { "Content-Type": "application/json" },
          status: 400,
        })
      )
    ).resolves.toBe("Request failed");
  });
});
