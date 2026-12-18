// Re-export the Workers-native module so CJS `require("path")` calls resolve
// to a bundled ESM module (a static `node:` import) instead of a runtime
// `require()`, which Cloudflare Workers does not provide.
// Named destructuring (rather than `export *`) because @types/node declares
// this module with `export =`.
import path from "node:path";

export const {
  basename,
  delimiter,
  dirname,
  extname,
  format,
  isAbsolute,
  join,
  normalize,
  parse,
  posix,
  relative,
  resolve,
  sep,
  toNamespacedPath,
  win32,
} = path;

export { default } from "node:path";
