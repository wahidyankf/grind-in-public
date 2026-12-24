import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "../login_page";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});
