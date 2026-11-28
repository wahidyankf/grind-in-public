import type { FileSystem } from "../../src/migrate.js";

// Serves migration files from memory, keyed by file name.
export function createFakeFileSystem(
  files: Record<string, string>,
): FileSystem {
  return {
    async readdir() {
      return Object.keys(files);
    },
    async readFile(path) {
      const name = path.split("/").at(-1) ?? "";
      const text = files[name];
      if (text === undefined) {
        throw new Error(`no such file: ${name}`);
      }
      return text;
    },
  };
}
