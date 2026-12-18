// Minimal `fs` stub for CJS `require("fs")` calls bundled into the worker.
// Workers have no filesystem, so this must stay dependency-free: no static
// `node:fs` import (unavailable in the deployed worker). Only the functions
// the bundle touches are exported; PostCSS destructures these at load time
// but only calls them for file-based source maps, which never happens here.

export function existsSync(): boolean {
  return false;
}

export function readFileSync(): never {
  throw new Error("[shim] node:fs is unavailable in this runtime");
}

export function realpathSync(path: string): string {
  return path;
}
