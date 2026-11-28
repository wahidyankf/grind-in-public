import { pathToFileURL } from "node:url";

// Runs run(...args) only when the script Node started is this module, so importing the module has no effect.
export async function runIfEntry<Args extends unknown[]>(
  argv1: string | undefined,
  moduleUrl: string,
  run: (...args: Args) => unknown,
  ...args: Args
): Promise<void> {
  if (argv1 !== undefined && pathToFileURL(argv1).href === moduleUrl) {
    await run(...args);
  }
}
