import assert from "node:assert/strict";
import { test } from "node:test";

import { planSchema } from "./db-push.mjs";
import { diffFields, drifts, extractJson, extraFields } from "./emdash.mjs";

const TEAM_SLUG_RE = /projects\.team/u;
const TITLE_SLUG_RE = /projects\.title/u;

test("diffs seed fields against live fields in both directions", () => {
  const collection = {
    slug: "projects",
    fields: [
      { slug: "title", type: "string", required: true, searchable: true },
      { slug: "featured", type: "boolean" },
      { slug: "team", type: "reference" },
    ],
  };
  const live = [
    { slug: "title", type: "string", required: true, searchable: false },
    { slug: "legacy", type: "text", required: false, searchable: false },
  ];

  const diff = diffFields(collection, live);
  assert.deepEqual(
    diff.adds.map((field) => field.slug),
    ["featured"]
  );
  assert.equal(diff.skips.length, 1);
  assert.match(diff.skips[0], TEAM_SLUG_RE);
  assert.equal(diff.mismatches.length, 1);
  assert.match(diff.mismatches[0], TITLE_SLUG_RE);

  assert.deepEqual(extraFields(collection, live), ["projects.legacy"]);

  assert.equal(
    drifts({
      adds: diff.adds,
      creates: [],
      extras: ["projects.legacy"],
      mismatches: diff.mismatches,
      skips: diff.skips,
    }),
    true
  );
  assert.equal(
    drifts({ adds: [], creates: [], extras: [], mismatches: [], skips: [] }),
    false
  );
});

test("plans fields and skipped references for collections being created", () => {
  const seed = {
    collections: [
      {
        slug: "projects",
        fields: [
          { slug: "title", type: "string", required: true },
          { slug: "team", type: "reference" },
        ],
      },
    ],
  };

  const plan = planSchema(seed, [], () => {
    throw new Error("should not fetch live fields for a new collection");
  });

  assert.deepEqual(
    plan.creates.map((c) => c.slug),
    ["projects"]
  );
  assert.deepEqual(
    plan.adds.map((a) => `${a.collection.slug}.${a.field.slug}`),
    ["projects.title"]
  );
  assert.equal(plan.skips.length, 1);
  assert.match(plan.skips[0], TEAM_SLUG_RE);
});

test("extracts JSON past bracketed log preamble lines", () => {
  const stdout = [
    "[emdash] Connecting to target...",
    "[warn] Local cache cold",
    '{"collections":[{"slug":"posts"}]}',
  ].join("\n");

  assert.deepEqual(JSON.parse(extractJson(stdout)), {
    collections: [{ slug: "posts" }],
  });
  assert.equal(extractJson("[info] no json here"), "");
  assert.equal(extractJson('{\n  "nested": {}\n  {"only":"indented"}'), "");
});
