import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { type Mock, afterEach, describe, expect, it, vi } from "vitest";
import type { Session } from "./auth";
import { LoginForm } from "./login_form";
import { stubFetchJson } from "../tests/support/fetch_double";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderForm(
  onLoggedIn: Mock<(session: Session) => void> = vi.fn<(session: Session) => void>()
): Mock<(session: Session) => void> {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <LoginForm onLoggedIn={onLoggedIn} />
    </QueryClientProvider>
  );
  return onLoggedIn;
}

function fill(email: string, password: string): void {
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));
}

describe("LoginForm", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/login.feature: A wrong password shows the server message
  it("shows the server message for a wrong password", async () => {
    expect.hasAssertions();
    stubFetchJson(401, { message: "Invalid email or password" });
    renderForm();

    fill("user@example.com", "wrong horse");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Invalid email or password");
  });

  // @scenario specs/apps/knowledge-base/web/behaviours/login.feature: An invalid email or an empty password shows a validation error and sends no request
  it.each([
    ["not-an-email", "correct horse battery", "Enter a valid email"],
    ["user@example.com", "", "Enter your password"],
  ])("shows '%s' and '%s' as a validation error without calling the API", (email, password, message) => {
    expect.hasAssertions();
    const fetchMock = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    fill(email, password);

    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes the session to onLoggedIn after a successful login", async () => {
    expect.hasAssertions();
    stubFetchJson(200, {
      accessToken: "token",
      expiresIn: 900,
      tokenType: "bearer",
      user: { email: "user@example.com", id: "1" },
    });
    const onLoggedIn = renderForm();

    fill("user@example.com", "correct horse");

    await vi.waitFor(() => {
      expect(onLoggedIn).toHaveBeenCalledWith({
        accessToken: "token",
        user: { email: "user@example.com", id: "1" },
      });
    });
  });
});
