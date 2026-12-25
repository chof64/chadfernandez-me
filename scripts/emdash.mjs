#!/usr/bin/env node
/**
 * Shared helpers for the db:* scripts: repo paths, local CLI resolution,
 * and spawning the EmDash CLI. Not run directly.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const SEED_PATH = join(root, ".emdash", "seed.json");
const JSON_START_RE = /^[[{]/;

export function fail(message) {
  console.error(`db: ${message}`);
  process.exit(1);
}

export function packageBin(packageName, binName) {
  const packageDir = join(root, "node_modules", packageName);
  const packagePath = join(packageDir, "package.json");
  if (!existsSync(packagePath)) {
    fail(`run \`pnpm install\` first (${packageName} is missing)`);
  }
  const bin = JSON.parse(readFileSync(packagePath, "utf8")).bin;
  const relative = typeof bin === "string" ? bin : bin[binName];
  if (!relative) {
    fail(`could not find the ${binName} binary in ${packageName}`);
  }
  return join(packageDir, relative);
}

export function runEmdash(args, { capture = false, timeoutMs = 120_000 } = {}) {
  const result = spawnSync(
    process.execPath,
    [packageBin("emdash", "emdash"), ...args],
    {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
      stdio: capture ? "pipe" : "inherit",
      timeout: timeoutMs,
    }
  );
  if (result.error) {
    fail(`emdash ${args[0]} failed: ${result.error.message}`);
  }
  if (!capture && result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  return result;
}

/**
 * Extract the JSON payload from CLI stdout, skipping log/banner preamble.
 * Finds the first line starting with `[` or `{` and keeps everything after.
 */
export function extractJson(output) {
  const lines = output.split("\n");
  const start = lines.findIndex((line) => JSON_START_RE.test(line.trim()));
  return start === -1 ? "" : lines.slice(start).join("\n");
}
