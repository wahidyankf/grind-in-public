import { RouterProvider } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { vi } from "vitest";
import { getRouter } from "../../src/router";

// Renders the app the way the browser does: the real router, on the browser history, at the given path.
export async function renderRealAppAt(path: string) {
  // jsdom does not scroll, and the router asks it to on each navigation.
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  window.history.replaceState(null, "", path);
  const router = getRouter();
  await router.load();
  return render(<RouterProvider router={router} />);
}
