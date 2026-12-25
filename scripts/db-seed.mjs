#!/usr/bin/env node
/**
 * Sync the local EmDash dev database with the committed seed file.
 *
 *   node scripts/db-seed.mjs apply    Apply .emdash/seed.json to local D1
 *   node scripts/db-seed.mjs export   Regenerate .emdash/seed.json from local D1
 *
 * Apply targets the wrangler local D1 sqlite file that `pnpm dev` uses
 * (`.wrangler/state/v3/d1/...`), bootstrapping it first when this checkout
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

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SEED_PATH = join(root, ".emdash", "seed.json");
const D1_DIR = join(
  root,
  ".wrangler",
  "state",
  "v3",
  "d1",
  "miniflare-D1DatabaseObject"
);
const D1_DATABASE_NAME_RE =
  /\[\[d1_databases]][^[]*?database_name\s*=\s*"([^"]+)"/;

function fail(message) {
  console.error(`db-seed: ${message}`);
  process.exit(1);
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

function d1DatabaseName() {
  const match = readFileSync(join(root, "wrangler.toml"), "utf8").match(
    D1_DATABASE_NAME_RE
  );
  if (!match) {
    fail(
      "could not find database_name under [[d1_databases]] in wrangler.toml"
    );
  }
  return match[1];
}

function packageBin(packageName, binName) {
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

/**
 * Create local D1 state via wrangler (no auth needed for --local), then
 * return the sqlite path. Wrangler and `pnpm dev` share the same file.
 */
function bootstrapLocalD1() {
  console.log("db-seed: no local D1 state; initializing with wrangler…");
  const result = spawnSync(
    process.execPath,
    [
      packageBin("wrangler", "wrangler"),
      "d1",
      "execute",
      d1DatabaseName(),
      "--local",
      "--command",
      "SELECT 1",
    ],
    { cwd: root, encoding: "utf8", stdio: "pipe" }
  );
  if (result.status !== 0) {
    fail(
      `wrangler could not initialize local D1:\n${result.stderr || result.stdout}`.trim()
    );
  }
  return findLocalD1();
}

function runEmdash(args, { capture = false } = {}) {
  const result = spawnSync(
    process.execPath,
    [packageBin("emdash", "emdash"), ...args],
    {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 256 * 1024 * 1024,
      stdio: capture ? "pipe" : "inherit",
    }
  );
  if (!capture && result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  return result;
}

function applySeed(extras) {
  if (!existsSync(SEED_PATH)) {
    fail(
      "no .emdash/seed.json; run `pnpm db:seed:export` from a checkout whose local admin has the schema, then commit the file"
    );
  }
  const db = findLocalD1() ?? bootstrapLocalD1();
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
  const stdout = result.stdout ?? "";
  const jsonText = stdout.slice(
    stdout.indexOf("{"),
    stdout.lastIndexOf("}") + 1
  );
  let seed;
  try {
    seed = JSON.parse(jsonText);
  } catch {
    fail("could not parse seed JSON from export-seed output");
  }
  if (!Array.isArray(seed.collections)) {
    fail("export-seed output is missing the collections array");
  }
  if (existsSync(SEED_PATH) && !force) {
    const previous = JSON.parse(readFileSync(SEED_PATH, "utf8"));
    const previousSlugs = (previous.collections ?? []).map((c) => c.slug);
    const freshSlugs = new Set(seed.collections.map((c) => c.slug));
    const lost = previousSlugs.filter((slug) => !freshSlugs.has(slug));
    if (lost.length > 0) {
      fail(
        `local database is missing collections in the committed seed (${lost.join(", ")}); export from the checkout with the full schema, or pass --force`
      );
    }
  }
  mkdirSync(dirname(SEED_PATH), { recursive: true });
  writeFileSync(SEED_PATH, `${JSON.stringify(seed, null, 2)}\n`);
  const summary = summarizeSeed(seed);
  console.log(
    `db-seed: wrote .emdash/seed.json (${summary.count} collections, ${summary.fields} fields: ${summary.slugs}); review and commit it`
  );
}

const [mode, ...extras] = process.argv.slice(2);
if (mode === "apply") {
  applySeed(extras);
} else if (mode === "export") {
  exportSeed(extras);
} else {
  fail("usage: db-seed.mjs <apply|export> [extra emdash args]");
}
