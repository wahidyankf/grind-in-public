import { vi } from "vitest";

// Stubs the global fetch with one JSON response, the double the unit tests use for the API.
export function stubFetchJson(status: number, body: unknown) {
  const fetchDouble = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchDouble);
  return fetchDouble;
}
