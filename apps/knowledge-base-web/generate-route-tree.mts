// Writes src/routeTree.gen.ts from src/routes. TanStack Router generates the file on every build; this runs the same
// plugin without a build, so typecheck, lint, test and build can start from a fresh clone, where the file is untracked.
import { createServer } from "vite";

const configFile = `${import.meta.dirname}/vite.config.ts`;

// Creating the server runs the router plugin's build start, which writes the route tree. Closing it at once keeps the
// watchers and the port out of this run.
const server = await createServer({
  appType: "custom",
  configFile,
  logLevel: "error",
  server: { hmr: false, middlewareMode: true, watch: null },
});
await server.close();
