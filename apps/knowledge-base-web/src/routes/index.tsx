import { createFileRoute } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { useAuth } from "../auth";

function HomePage(): ReactElement {
  const { session } = useAuth();
  if (!session) {
    return <p>You are not signed in.</p>;
  }
  return <p>Signed in as {session.user.email}</p>;
}

export const Route = createFileRoute("/")({
  component: HomePage,
});
