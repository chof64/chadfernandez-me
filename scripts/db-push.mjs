#!/usr/bin/env node
/**
 * Push the committed seed schema to a live EmDash instance (local dev,
 * preview, or production). Additive only: creates missing collections and
 * adds missing fields; never deletes, renames, or alters existing schema.
 * Inspect-first makes re-runs safe (the underlying `emdash schema`
 * commands are not idempotent on their own). Stops on the first error.
 *
 *   pnpm db:push --url https://chadfernandez.me [--yes] [--dry-run]
 *
 * Auth: `emdash login --url <site>` once (stored credentials), an API token
 * from admin Settings → API Tokens via --token/EMDASH_TOKEN, or nothing for
 * local dev with no auth configured. The target is always explicit (no
 * default), and non-localhost targets prompt for confirmation unless --yes.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve as resolvePath } from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import {
  diffFields,
  drifts,
  extractJson,
  extraFields,
  fail,
  runEmdash,
  SEED_PATH,
} from "./emdash.mjs";

const LOCALHOST_RE = /^(?:localhost|127\.0\.0\.1|\[?::1\]?)$/u;

function printHelp() {
  console.log(`Usage: pnpm db:push --url <site> [--token <token>] [--yes] [--dry-run] [--check]

Push .emdash/seed.json collections and fields to a live instance.
Additive only (never deletes); warns about extras, mismatches, and
skipped reference fields.

Options:
  --url <site>    Target instance (or EMDASH_URL). Always required.
  --token <tok>   Auth token (or EMDASH_TOKEN, or stored login credentials).
  --yes           Skip the confirmation prompt for non-localhost targets.
  --dry-run       Print the plan without applying anything.
  --check         Like --dry-run, but exit 1 when the target differs (for CI).`);
}

const BOOLEAN_FLAGS = {
  "--check": "check",
  "--dry-run": "dryRun",
  "--yes": "yes",
};

/**
 * @param {string[]} argv
 * @returns {{ check: boolean, dryRun: boolean, token: string | null, url: string | null, yes: boolean }}
 */
function parseArgs(argv) {
  const options = {
    check: false,
    dryRun: false,
    token: null,
    url: process.env.EMDASH_URL ?? null,
    yes: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    } else if (Object.hasOwn(BOOLEAN_FLAGS, arg)) {
      options[BOOLEAN_FLAGS[arg]] = true;
    } else if (arg === "--url" || arg === "--token") {
      const value = argv[i + 1];
      if (value === undefined) {
        fail(`${arg} requires a value`);
      }
      options[arg.slice(2)] = value;
      i += 1;
    } else if (arg.startsWith("--url=") || arg.startsWith("--token=")) {
      const [flag, ...rest] = arg.split("=");
      options[flag.slice(2)] = rest.join("=");
    } else {
      fail(`unknown argument ${arg} (see pnpm db:push --help)`);
    }
  }
  return options;
}

function isLocalhostTarget(url) {
  try {
    return LOCALHOST_RE.test(new URL(url).hostname);
  } catch {
    fail(`invalid --url: ${url}`);
  }
}

function liveJson(args, url, token) {
  const result = runEmdash(
    [...args, "--json", "-u", url, ...(token ? ["-t", token] : [])],
    { capture: true }
  );
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || "").trim();
    fail(`emdash ${args.join(" ")} failed${detail ? `:\n${detail}` : ""}`);
  }
  try {
    return JSON.parse(extractJson(result.stdout ?? ""));
  } catch {
    fail(`could not parse JSON from emdash ${args.join(" ")}`);
  }
}

async function confirmApply(question) {
  // readline's question() never resolves on closed stdin, so resolve
  // `false` when the interface closes without an answer instead of hanging.
  // Piped answers (e.g. `echo y |`) still work: they resolve first.
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    return await new Promise((resolve) => {
      let done = false;
      const finish = (value) => {
        if (!done) {
          done = true;
          resolve(value);
        }
      };
      rl.question(`${question} [y/N] `, (answer) => {
        const normalized = answer.trim().toLowerCase();
        finish(normalized === "y" || normalized === "yes");
      });
      rl.on("close", () => finish(false));
    });
  } finally {
    rl.close();
  }
}

function targetArgs(url, token) {
  return ["-u", url, ...(token ? ["-t", token] : [])];
}

function loadSeed() {
  if (!existsSync(SEED_PATH)) {
    fail(
      "no .emdash/seed.json; run `pnpm db:seed:export` first, then commit it"
    );
  }
  let seed;
  try {
    seed = JSON.parse(readFileSync(SEED_PATH, "utf8"));
  } catch {
    fail("could not parse .emdash/seed.json as JSON");
  }
  if (!Array.isArray(seed.collections)) {
    fail("seed file is missing the collections array");
  }
  return seed;
}

function liveFields(url, token, slug) {
  const detail = liveJson(["schema", "get", slug], url, token);
  return detail.fields ?? [];
}

/** Order-insensitive comparison for `supports` arrays. */
function sameSupports(live, seed) {
  const a = [...(live ?? [])].sort().join(",");
  const b = [...(seed ?? [])].sort().join(",");
  return a === b;
}

/**
 * Build a push plan from the seed and live schema data.
 * Collections in `creates` are diffed against an empty field list so
 * dry-runs and prompts include the fields and skipped relations that
 * applying them will produce.
 */
export function planSchema(seed, liveCollections, getFields) {
  const liveBySlug = new Map(liveCollections.map((c) => [c.slug, c]));
  const seedSlugs = new Set(seed.collections.map((c) => c.slug));
  const creates = seed.collections.filter((c) => !liveBySlug.has(c.slug));
  const adds = [];
  const skips = [];
  const mismatches = [];
  const extras = liveCollections
    .filter((c) => !seedSlugs.has(c.slug))
    .map((c) => `collection "${c.slug}"`);
  for (const collection of seed.collections) {
    const live = liveBySlug.get(collection.slug);
    if (!live) {
      const diff = diffFields(collection, []);
      adds.push(...diff.adds.map((field) => ({ collection, field })));
      skips.push(...diff.skips);
      continue;
    }
    if (!sameSupports(live.supports, collection.supports)) {
      mismatches.push(
        `collection "${collection.slug}" (live supports: ${(live.supports ?? []).join(", ")}; seed supports: ${(collection.supports ?? []).join(", ")})`
      );
    }
    const fields = getFields(collection.slug);
    const diff = diffFields(collection, fields);
    adds.push(...diff.adds.map((field) => ({ collection, field })));
    skips.push(...diff.skips);
    mismatches.push(...diff.mismatches);
    extras.push(...extraFields(collection, fields));
  }
  return { adds, creates, extras, mismatches, skips };
}

function computePlan(seed, url, token) {
  const liveCollections = liveJson(["schema", "list"], url, token);
  return planSchema(seed, liveCollections, (slug) =>
    liveFields(url, token, slug)
  );
}

function printPlan(plan) {
  const { adds, creates, extras, mismatches, skips } = plan;
  if (creates.length > 0) {
    console.log(
      `db-push: ${creates.length} collection(s) to create: ${creates.map((c) => c.slug).join(", ")}`
    );
  }
  if (adds.length > 0) {
    console.log(
      `db-push: ${adds.length} field(s) to add: ${adds.map((a) => `${a.collection.slug}.${a.field.slug} (${a.field.type})`).join(", ")}`
    );
  }
  if (!drifts(plan)) {
    console.log("db-push: target already matches the seed schema");
  } else if (creates.length === 0 && adds.length === 0) {
    console.log("db-push: nothing to apply");
  }
  for (const skip of skips) {
    console.log(`db-push: warning: skipping reference field ${skip}`);
  }
  for (const mismatch of mismatches) {
    console.log(
      `db-push: warning: differs and will not be touched: ${mismatch}`
    );
  }
  for (const extra of extras) {
    console.log(
      `db-push: warning: ${extra} exists on target but not in seed; delete it on the target or export it into the seed`
    );
  }
}

function applyCreates(creates, url, token) {
  for (const collection of creates) {
    runEmdash([
      "schema",
      "create",
      collection.slug,
      "--label",
      collection.label ?? collection.slug,
      ...(collection.labelSingular
        ? ["--label-singular", collection.labelSingular]
        : []),
      ...(collection.description
        ? ["--description", collection.description]
        : []),
      ...targetArgs(url, token),
    ]);
  }
}

function applyAdds(seed, url, token) {
  let applied = 0;
  for (const collection of seed.collections) {
    const detail = liveJson(["schema", "get", collection.slug], url, token);
    const { adds } = diffFields(collection, detail.fields ?? []);
    for (const field of adds) {
      runEmdash([
        "schema",
        "add-field",
        collection.slug,
        field.slug,
        "--type",
        field.type,
        "--label",
        field.label ?? field.slug,
        ...(field.required ? ["--required"] : []),
        ...targetArgs(url, token),
      ]);
      applied += 1;
    }
  }
  return applied;
}

async function main() {
  const { check, dryRun, token, url, yes } = parseArgs(process.argv.slice(2));
  if (!url) {
    fail("target required: pass --url https://... or set EMDASH_URL");
  }
  const local = isLocalhostTarget(url);
  const seed = loadSeed();

  console.log(`db-push: target ${url}`);
  const plan = computePlan(seed, url, token);
  printPlan(plan);

  const pending = plan.creates.length + plan.adds.length;
  // biome-ignore lint/suspicious/noUnnecessaryConditions: parseArgs assigns these flags via computed keys, which Biome can't track
  if (dryRun || check) {
    console.log(`db-push: dry run, nothing applied (${pending} pending)`);
    // biome-ignore lint/suspicious/noUnnecessaryConditions: see above; --check sets this flag at runtime
    if (check && drifts(plan)) {
      fail(
        pending > 0
          ? "target differs from the seed; run without --check to apply"
          : "target differs from the seed; resolve the warnings above, then re-run"
      );
    }
    return;
  }
  if (pending === 0) {
    reportDrift(plan);
    return;
  }
  if (!(local || yes)) {
    const confirmed = await confirmApply(
      `Apply ${pending} change(s) to ${url}?`
    );
    if (!confirmed) {
      fail("aborted (pass --yes to apply non-interactively)");
    }
  }

  applyCreates(plan.creates, url, token);
  const applied = applyAdds(seed, url, token);
  console.log(
    `db-push: done (${plan.creates.length} created, ${applied} added)`
  );
  const after = computePlan(seed, url, token);
  if (drifts(after)) {
    printPlan(after);
    reportDrift(after);
  }
}

function reportDrift(plan) {
  if (!drifts(plan)) {
    return;
  }
  fail(
    "target still differs from the seed: finish these steps in admin, then re-run"
  );
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  resolvePath(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  await main();
}
