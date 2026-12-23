import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HeadContent, Link, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { AuthProvider } from "../auth";

const queryClient = new QueryClient();

function RootDocument({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent(): ReactElement {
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

export const Route = createRootRoute({
  component: RootComponent,
  head: () => ({
    meta: [
      // oxlint-disable-next-line unicorn/text-encoding-identifier-case -- the HTML standard spells this encoding utf-8.
      { charSet: "utf-8" },
      { content: "width=device-width, initial-scale=1", name: "viewport" },
      { title: "Knowledge Base" },
    ],
  }),
});
