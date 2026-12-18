// Re-export the Workers-native module so CJS `require("util")` calls resolve
// to a bundled ESM module (a static `node:` import) instead of a runtime
// `require()`, which Cloudflare Workers does not provide.
export * from "node:util";
