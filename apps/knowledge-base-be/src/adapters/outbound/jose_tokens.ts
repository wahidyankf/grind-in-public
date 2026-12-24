import { SignJWT, jwtVerify } from "jose";
import type { TokenSigner } from "../../application/ports.js";

const ALGORITHM = "HS256";
const MS_PER_SECOND = 1000;

// Times are seconds since the Unix epoch, passed in by the caller so that tests can fix them.
export async function signAccessToken(
  userId: string,
  secret: string,
  ttlSeconds: number,
  issuedAtSeconds: number
): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(userId)
    .setIssuedAt(issuedAtSeconds)
    .setExpirationTime(issuedAtSeconds + ttlSeconds)
    .sign(new TextEncoder().encode(secret));
}

// Returns the user id from a valid token at the given time. Throws if the signature or expiry is wrong.
export async function verifyAccessToken(token: string, secret: string, atSeconds: number): Promise<string> {
  const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
    algorithms: [ALGORITHM],
    currentDate: new Date(atSeconds * MS_PER_SECOND),
  });
  if (typeof payload.sub !== "string" || payload.sub === "") {
    throw new Error("Token has no subject");
  }
  return payload.sub;
}

// Binds the secret once, so the application layer never sees it.
export function createJoseTokenSigner(secret: string): TokenSigner {
  return {
    sign: async (userId, ttlSeconds, issuedAtSeconds) => signAccessToken(userId, secret, ttlSeconds, issuedAtSeconds),
  };
}
