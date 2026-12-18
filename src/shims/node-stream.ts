// Re-export the Workers-native module so CJS `require("stream")` calls resolve
// to a bundled ESM module (a static `node:` import) instead of a runtime
// `require()`, which Cloudflare Workers does not provide.
// Named destructuring (rather than `export *`) because @types/node declares
// this module with `export =`.
import stream from "node:stream";

export const {
  Duplex,
  PassThrough,
  Readable,
  Stream,
  Transform,
  Writable,
  addAbortSignal,
  finished,
  pipeline,
  promises,
} = stream;

export { default } from "node:stream";
