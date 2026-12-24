import { createRootRoute } from "@tanstack/react-router";
import { RootComponent } from "../root_component";

export const Route = createRootRoute({
  component: RootComponent,
  head: () => ({
    meta: [
      { charSet: "utf8" },
      { content: "width=device-width, initial-scale=1", name: "viewport" },
      { title: "Knowledge Base" },
    ],
  }),
});
