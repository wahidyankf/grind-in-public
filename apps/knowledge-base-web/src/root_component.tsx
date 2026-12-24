import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Link, Outlet } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { AuthProvider } from "./auth";
import { RootDocument } from "./root_document";

const queryClient = new QueryClient();

export function RootComponent(): ReactElement {
  return (
    <RootDocument>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <main>
            <nav>
              <Link to="/">Home</Link> <Link to="/register">Register</Link> <Link to="/login">Log in</Link>
            </nav>
            <Outlet />
          </main>
        </AuthProvider>
      </QueryClientProvider>
    </RootDocument>
  );
}
