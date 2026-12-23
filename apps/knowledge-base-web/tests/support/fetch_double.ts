import { vi } from "vitest";

// Stubs the global fetch with one JSON response, the double the unit tests use for the API.
export function stubFetchJson(status: number, body: unknown): ReturnType<typeof vi.fn> {
  const fetchDouble = vi.fn().mockResolvedValue(
    Response.json(body, {
      headers: { "Content-Type": "application/json" },
      status,
    })
  );
  vi.stubGlobal("fetch", fetchDouble);
  return fetchDouble;
}
