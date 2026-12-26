import assert from "node:assert/strict";
import { test } from "node:test";
import { diffFields, drifts, extraFields } from "./emdash.mjs";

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
