import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, loginUser, registerUser } from "./api";
import { stubFetchJson } from "../tests/support/fetch_double";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("registerUser", () => {
  it("posts JSON to the register route and returns the user", async () => {
    const fetchMock = stubFetchJson(201, {
      id: "1",
      email: "user@example.com",
    });

    const user = await registerUser("user@example.com", "correct horse");

    expect(user).toEqual({ id: "1", email: "user@example.com" });
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "user@example.com",
        password: "correct horse",
      }),
    });
  });

  it("throws an ApiError with the server message on failure", async () => {
    stubFetchJson(409, { message: "Email is already registered" });

    const error = await registerUser("user@example.com", "correct horse").catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(409);
    expect((error as ApiError).message).toBe("Email is already registered");
  });
});

describe("loginUser", () => {
  it("returns the access token and user", async () => {
    stubFetchJson(200, {
      accessToken: "token",
      tokenType: "bearer",
      expiresIn: 900,
      user: { id: "1", email: "user@example.com" },
    });

    const session = await loginUser("user@example.com", "correct horse");

    expect(session.accessToken).toBe("token");
    expect(session.user.email).toBe("user@example.com");
  });
});

describe("error messages", () => {
  // Each failure body that carries no usable message falls back to the generic text.
  async function messageFor(response: Response): Promise<string> {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    const error = await loginUser("user@example.com", "wrong").catch(
      (caught: unknown) => caught,
    );
    return (error as ApiError).message;
  }

  it("uses the generic text when the failure body is not JSON", async () => {
    expect(
      await messageFor(new Response("upstream down", { status: 502 })),
    ).toBe("Request failed");
  });

  it.each([
    ["null", null],
    ["a number", 5],
    ["an object without a message", { error: "nope" }],
    ["a message that is not text", { message: 42 }],
  ])(
    "uses the generic text when the failure body is %s",
    async (_label, body) => {
      expect(
        await messageFor(
          new Response(JSON.stringify(body), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          }),
        ),
      ).toBe("Request failed");
    },
  );
});
