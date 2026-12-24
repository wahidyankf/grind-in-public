import type { ReactElement } from "react";
import { useAuth } from "./auth_context";

export function HomePage(): ReactElement {
  const { session } = useAuth();
  if (!session) {
    return <p>You are not signed in.</p>;
  }
  return <p>Signed in as {session.user.email}</p>;
}
