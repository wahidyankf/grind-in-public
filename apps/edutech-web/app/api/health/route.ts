import { healthStatus } from "../../../domain/health";

// Playwright and load balancers call this to know the server is ready.
export function GET(): Response {
  return Response.json(healthStatus());
}
