import { type ReactElement, type ReactNode, useMemo, useState } from "react";
import type { PublicUser } from "./api";
import { AuthContext } from "./auth_context";

export interface Session {
  readonly accessToken: string;
  readonly user: PublicUser;
}

// The token lives in memory only. A page reload signs the user out, which is accepted for this first step.
export function AuthProvider({ children }: { readonly children: ReactNode }): ReactElement {
  const [session, setSession] = useState<Session | null>(null);
  const value = useMemo(() => ({ session, signIn: setSession }), [session]);
  return <AuthContext value={value}>{children}</AuthContext>;
}
