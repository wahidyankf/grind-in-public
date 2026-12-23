import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { AuthProvider, useAuth } from "./auth";

afterEach(() => {
  cleanup();
});

function SessionProbe(): ReactElement {
  const { session, signIn } = useAuth();
  return (
    <div>
      <p>{session ? `Signed in as ${session.user.email}` : "No session"}</p>
      <button
        type="button"
        onClick={() => {
          signIn({
            accessToken: "token",
            user: { email: "ada@example.com", id: "1" },
          });
        }}
      >
        Sign in
      </button>
    </div>
  );
}

describe("AuthProvider", () => {
  it("starts with no session and keeps the session it is given", () => {
    render(
      <AuthProvider>
        <SessionProbe />
      </AuthProvider>
    );
    expect(screen.getByText("No session")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByText("Signed in as ada@example.com")).toBeTruthy();
  });
});

describe("useAuth", () => {
  it("throws when it is used outside AuthProvider", () => {
    expect(() => render(<SessionProbe />)).toThrow("useAuth must be used inside AuthProvider");
  });
});
