import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { useAuth } from "../auth";
import { LoginForm } from "../login_form";

function LoginPage(): ReactElement {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  return (
    <section>
      <h1>Log in</h1>
      <LoginForm
        onLoggedIn={(session) => {
          signIn(session);
          void navigate({ to: "/" });
        }}
      />
    </section>
  );
}

export const Route = createFileRoute("/login")({
  component: LoginPage,
});
