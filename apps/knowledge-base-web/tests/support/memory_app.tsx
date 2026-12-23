import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { type RenderResult, render } from "@testing-library/react";
import { vi } from "vitest";
import { routeTree } from "../../src/routeTree.gen";

// Renders the real route tree on an in-memory history, so a unit test starts at any path without a browser.
// The router loads before the first render, so the page is ready when this resolves.
export async function renderAtPath(
  path: string
): Promise<RenderResult & { router: ReturnType<typeof createRouter<typeof routeTree>> }> {
  // Jsdom does not scroll, and the router asks it to on each navigation.
  vi.spyOn(globalThis, "scrollTo").mockReturnValue();
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [path] }),
    routeTree,
  });
  await router.load();
  const view = render(<RouterProvider router={router} />);
  return { router, ...view };
}
