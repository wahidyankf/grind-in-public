// The table the Vite dev and preview servers use to forward /api to the API.
export type ApiProxy = Record<string, { target: string }>;

export function buildApiProxy(apiPort: number): ApiProxy {
  return { "/api": { target: `http://localhost:${apiPort}` } };
}
