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
const JSON_START_RE = /^[[{]/u;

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
  const { bin } = JSON.parse(readFileSync(packagePath, "utf8"));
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
 * Tries each unindented line starting with `[` or `{` and returns the first
 * slice that parses as JSON, so bracketed log prefixes like `[emdash]` are
 * skipped without scanning indented nested lines.
 */
export function extractJson(output) {
  const lines = output.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    if (!JSON_START_RE.test(lines[i])) {
      continue;
    }
    const candidate = lines.slice(i).join("\n");
    try {
      JSON.parse(candidate);
      return candidate;
    } catch {
      // Not the start of the JSON payload (e.g. a `[info]` log line).
    }
  }
  return "";
}

/** Comparable shape of a field: type plus its boolean flags. */
function fieldSignature(field) {
  return [field.type, Boolean(field.required), Boolean(field.searchable)].join(
    ","
  );
}

/** Diff one collection's seed fields against its live fields. */
export function diffFields(collection, liveFields) {
  const liveBySlug = new Map(liveFields.map((field) => [field.slug, field]));
  const adds = [];
  const skips = [];
  const mismatches = [];
  for (const field of collection.fields ?? []) {
    if (!(field.slug && field.type)) {
      fail(
        `seed collection "${collection.slug}" has a field without slug/type`
      );
    }
    const live = liveBySlug.get(field.slug);
    if (!live) {
      if (field.type === "reference") {
        skips.push(
          `${collection.slug}.${field.slug} (create the relation in admin)`
        );
      } else {
        adds.push(field);
      }
    } else if (fieldSignature(live) !== fieldSignature(field)) {
      mismatches.push(
        `${collection.slug}.${field.slug} (live: ${live.type}${live.required ? ", required" : ""}${live.searchable ? ", searchable" : ""}; seed: ${field.type}${field.required ? ", required" : ""}${field.searchable ? ", searchable" : ""})`
      );
    }
  }
  return { adds, mismatches, skips };
}

/** Live fields with no counterpart in the seed collection. */
export function extraFields(collection, liveFields) {
  const seedSlugs = new Set((collection.fields ?? []).map((f) => f.slug));
  return liveFields
    .filter((field) => !seedSlugs.has(field.slug))
    .map((field) => `${collection.slug}.${field.slug}`);
}

/** Whether a push plan differs from the target in any direction. */
export function drifts({ adds, creates, extras, mismatches, skips }) {
  return (
    creates.length > 0 ||
    adds.length > 0 ||
    skips.length > 0 ||
    mismatches.length > 0 ||
    extras.length > 0
  );
}
