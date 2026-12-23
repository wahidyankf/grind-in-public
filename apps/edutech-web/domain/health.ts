/** The health answer the service gives. */
export interface HealthStatus {
  readonly status: "ok";
}

// A pure value with no framework import, so the answer is unit tested without Next.js.
export function healthStatus(): HealthStatus {
  return { status: "ok" };
}
