import {
  RouterProvider,
  createMemoryHistory,
  createRouter,
} from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { vi } from "vitest";
import { routeTree } from "../../src/routeTree.gen";

// Renders the real route tree on an in-memory history, so a unit test starts at any path without a browser.
// The router loads before the first render, so the page is ready when this resolves.
export async function renderAtPath(path: string) {
  // jsdom does not scroll, and the router asks it to on each navigation.
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  const view = render(<RouterProvider router={router} />);
  return { router, ...view };
}
