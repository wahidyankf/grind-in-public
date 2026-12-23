import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { RegisterForm } from "../register_form";

function RegisterPage(): ReactElement {
  const navigate = useNavigate();
  return (
    <section>
      <h1>Register</h1>
      <RegisterForm
        onRegistered={() => {
          void navigate({ to: "/login" });
        }}
      />
    </section>
  );
}

export const Route = createFileRoute("/register")({
  component: RegisterPage,
});
