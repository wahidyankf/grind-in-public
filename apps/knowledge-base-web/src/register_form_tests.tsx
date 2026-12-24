import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { type Mock, afterEach, describe, expect, it, vi } from "vitest";
import type { PublicUser } from "./api";
import { RegisterForm } from "./register_form";
import { stubFetchJson } from "../tests/support/fetch_double";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderForm(
  onRegistered: Mock<(user: PublicUser) => void> = vi.fn<(user: PublicUser) => void>()
): Mock<(user: PublicUser) => void> {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <RegisterForm onRegistered={onRegistered} />
    </QueryClientProvider>
  );
  return onRegistered;
}

function fill(email: string, password: string): void {
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole("button", { name: "Register" }));
}

describe("RegisterForm", () => {
  // @scenario specs/apps/knowledge-base/web/behaviours/register.feature: An invalid email or a password outside 8 to 64 characters shows a validation error and sends no request
  it.each([
    ["not-an-email", "correct horse battery", "Enter a valid email"],
    ["user@example.com", "abcdefg", "Password must be at least 8 characters"],
    ["user@example.com", "a".repeat(65), "Password must be at most 64 characters"],
  ])("shows '%s' and '%s' as a validation error without calling the API", (email, password, message) => {
    expect.hasAssertions();
    const fetchMock = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    fill(email, password);

    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // @scenario specs/apps/knowledge-base/web/behaviours/register.feature: A server rejection of the registration shows the server message
  it("shows the server message when the email is taken", async () => {
    expect.hasAssertions();
    stubFetchJson(409, { message: "Email is already registered" });
    renderForm();

    fill("user@example.com", "correct horse");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Email is already registered");
  });

  // @scenario specs/apps/knowledge-base/web/behaviours/register.feature: A server rejection of the registration shows the server message
  it("shows the server message when the password is refused", async () => {
    expect.hasAssertions();
    stubFetchJson(422, {
      message: "Password must be 8 to 64 characters and not a common password",
    });
    renderForm();

    fill("grace@example.com", "password");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Password must be 8 to 64 characters and not a common password");
  });

  it("calls onRegistered after a successful register", async () => {
    expect.hasAssertions();
    stubFetchJson(201, { email: "user@example.com", id: "1" });
    const onRegistered = renderForm();

    fill("user@example.com", "correct horse");

    await vi.waitFor(() => {
      expect(onRegistered).toHaveBeenCalledWith({
        email: "user@example.com",
        id: "1",
      });
    });
  });
});
