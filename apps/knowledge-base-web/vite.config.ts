import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { buildApiProxy } from "./src/api_proxy";

// The API runs on its own port. The dev and preview servers forward /api to it,
// so the browser calls one origin and no CORS setup is needed. KB_API_PORT lets a test run pick its API port.
const DEFAULT_API_PORT = 8200;
const proxy = buildApiProxy(Number(process.env.KB_API_PORT ?? DEFAULT_API_PORT));

export default defineConfig({
  // TanStack Start runs in SPA mode, so pages render in the browser only, as CSR.
  plugins: [tanstackStart({ spa: { enabled: true } }), react()],
  preview: { port: 3200, proxy },
  server: { port: 3200, proxy },
});
