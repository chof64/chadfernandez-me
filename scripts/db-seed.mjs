#!/usr/bin/env node
/**
 * Sync the local EmDash dev database with the committed seed file.
 *
 *   node scripts/db-seed.mjs apply    Apply .emdash/seed.json to local D1
 *   node scripts/db-seed.mjs export   Regenerate .emdash/seed.json from local D1
 *
 * Apply targets the local D1 sqlite file that `pnpm dev` uses
 * (`.cloudflare/state/v3/d1/...`), bootstrapping it first when this checkout
 * has never run dev. Extra arguments are forwarded to the underlying
 * `emdash seed` / `emdash export-seed` command, except `--force`, which
 * lets export drop collections missing from the local database.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  extractJson,
  fail,
  packageBin,
  root,
  runEmdash,
  SEED_PATH,
} from "./emdash.mjs";

const D1_DIR = join(
  root,
  ".cloudflare",
  "state",
  "v3",
  "d1",
  "miniflare-D1DatabaseObject"
);
/** Production worker config from cloudflare.config.ts (single source of truth). */
async function productionWorkerConfig() {
  const { default: define } = await import("../cloudflare.config.ts");
  const config =
    typeof define === "function" ? await define({ isPreview: false }) : define;
  if (!config?.worker) {
    fail("cloudflare.config.ts did not return a worker config");
  }
  return config.worker;
}

/** Absolute path of the local D1 sqlite file, or null when dev never ran. */
function findLocalD1() {
  if (!existsSync(D1_DIR)) {
    return null;
  }
  const matches = readdirSync(D1_DIR).filter(
    (file) => file.endsWith(".sqlite") && file !== "metadata.sqlite"
  );
  if (matches.length > 1) {
    fail(
      `found ${matches.length} local D1 files in ${D1_DIR}; delete stale state and retry`
    );
  }
  return matches.length === 1 ? join(D1_DIR, matches[0]) : null;
}

async function d1DatabaseId() {
  const worker = await productionWorkerConfig();
  const id = worker.env?.DB?.id;
  if (typeof id !== "string" || id.length === 0) {
    fail("could not find the DB binding id in cloudflare.config.ts");
  }
  return id;
}

/**
 * Create local D1 state via cf (no auth needed for --local), then
 * return the sqlite path. cf --local and `pnpm dev` share the same file.
 */
async function bootstrapLocalD1() {
  console.log("db-seed: no local D1 state; initializing with cf…");
  const result = spawnSync(
    process.execPath,
    [
      packageBin("cf", "cf"),
      "d1",
      "raw",
      await d1DatabaseId(),
      "--local",
      "--sql",
      "SELECT 1",
    ],
    { cwd: root, encoding: "utf8", stdio: "pipe" }
  );
  if (result.status !== 0) {
    fail(
      `cf could not initialize local D1:\n${result.stderr || result.stdout}`.trim()
    );
  }
  return findLocalD1();
}

async function applySeed(extras) {
  if (!existsSync(SEED_PATH)) {
    fail(
      "no .emdash/seed.json; run `pnpm db:seed:export` from a checkout whose local admin has the schema, then commit the file"
    );
  }
  const db = findLocalD1() ?? (await bootstrapLocalD1());
  if (!db) {
    fail("could not locate the local D1 file after initializing it");
  }
  const hasConflictFlag = extras.some((arg) => arg.startsWith("--on-conflict"));
  runEmdash([
    "seed",
    SEED_PATH,
    "-d",
    db,
    "--cwd",
    root,
    ...(hasConflictFlag ? [] : ["--on-conflict", "skip"]),
    ...extras,
  ]);
}

/** Collections/fields in `previous` that `seed` no longer has. */
export function findLostSchema(seed, previous) {
  const fresh = new Map((seed.collections ?? []).map((c) => [c.slug, c]));
  const lost = (previous.collections ?? [])
    .map((c) => c.slug)
    .filter((slug) => !fresh.has(slug));
  const lostFields = [];
  for (const collection of previous.collections ?? []) {
    const freshSlugs = new Set(
      (fresh.get(collection.slug)?.fields ?? []).map((f) => f.slug)
    );
    for (const field of collection.fields ?? []) {
      if (!freshSlugs.has(field.slug)) {
        lostFields.push(`${collection.slug}.${field.slug}`);
      }
    }
  }
  return { lost, lostFields };
}

/** Refuse to overwrite the seed when the fresh export drops schema. */
function assertNoLostSchema(seed) {
  let previous;
  try {
    previous = JSON.parse(readFileSync(SEED_PATH, "utf8"));
  } catch {
    fail("could not parse .emdash/seed.json as JSON");
  }
  const { lost, lostFields } = findLostSchema(seed, previous);
  if (lost.length > 0) {
    fail(
      `local database is missing collections in the committed seed (${lost.join(", ")}); export from the checkout with the full schema, or pass --force`
    );
  }
  if (lostFields.length > 0) {
    fail(
      `local database is missing fields in the committed seed (${lostFields.join(", ")}); export from the checkout with the full schema, or pass --force`
    );
  }
}

function summarizeSeed(seed) {
  const collections = seed.collections ?? [];
  const fields = collections.reduce(
    (sum, collection) => sum + (collection.fields?.length ?? 0),
    0
  );
  const slugs = collections.map((collection) => collection.slug).join(", ");
  return { count: collections.length, fields, slugs };
}

function exportSeed(extras) {
  const force = extras.includes("--force");
  const forwarded = extras.filter((arg) => arg !== "--force");
  const db = findLocalD1();
  if (!db) {
    fail(
      "no local D1 database; run `pnpm dev`, create the schema in /_emdash/admin, then retry"
    );
  }
  const result = runEmdash(
    ["export-seed", "-d", db, "--cwd", root, ...forwarded],
    { capture: true }
  );
  if (result.status !== 0) {
    process.stderr.write(result.stderr);
    process.exit(result.status ?? 1);
  }
  let seed;
  try {
    seed = JSON.parse(extractJson(result.stdout ?? ""));
  } catch {
    fail("could not parse seed JSON from export-seed output");
  }
  if (!Array.isArray(seed.collections)) {
    fail("export-seed output is missing the collections array");
  }
  if (existsSync(SEED_PATH) && !force) {
    assertNoLostSchema(seed);
  }
  mkdirSync(dirname(SEED_PATH), { recursive: true });
  writeFileSync(SEED_PATH, `${JSON.stringify(seed, null, 2)}\n`);
  const summary = summarizeSeed(seed);
  console.log(
    `db-seed: wrote .emdash/seed.json (${summary.count} collections, ${summary.fields} fields: ${summary.slugs}); review and commit it`
  );
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const [mode, ...extras] = process.argv.slice(2);
  if (mode === "apply") {
    await applySeed(extras);
  } else if (mode === "export") {
    exportSeed(extras);
  } else {
    fail("usage: db-seed.mjs <apply|export> [extra emdash args]");
  }
}
