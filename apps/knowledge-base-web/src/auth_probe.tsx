import type { ReactElement } from "react";
import { useAuth } from "./auth_context";

export function SessionProbe(): ReactElement {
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
