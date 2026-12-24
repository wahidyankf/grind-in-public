import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AuthProvider } from "./auth";
import { SessionProbe } from "./auth_probe";

afterEach(() => {
  cleanup();
});

describe("AuthProvider", () => {
  it("starts with no session and keeps the session it is given", () => {
    expect.hasAssertions();
    render(
      <AuthProvider>
        <SessionProbe />
      </AuthProvider>
    );
    expect(screen.getByText("No session")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByText("Signed in as ada@example.com")).toBeDefined();
  });
});

describe("useAuth", () => {
  it("throws when it is used outside AuthProvider", () => {
    expect.hasAssertions();
    expect(() => render(<SessionProbe />)).toThrow("useAuth must be used inside AuthProvider");
  });
});
