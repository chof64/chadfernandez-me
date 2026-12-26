import assert from "node:assert/strict";
import { test } from "node:test";
import {
  entryDisplayDate,
  entryTerms,
  entryUpdatedDate,
  formatEntryDate,
  selectFeatured,
} from "./collection.ts";

function fakeEntry(slug: string | null, featured?: boolean | null) {
  return { data: { featured, slug } };
}

test("formats CMS dates as short US dates", () => {
  assert.equal(
    formatEntryDate(new Date("2026-12-17T10:00:00Z")),
    "Dec 17, 2026"
  );
  assert.equal(formatEntryDate("2026-01-05T00:00:00Z"), "Jan 5, 2026");
});

test("returns null for missing or invalid dates", () => {
  assert.equal(formatEntryDate(null), null);
  assert.equal(formatEntryDate(undefined), null);
  assert.equal(formatEntryDate("not-a-date"), null);
  assert.equal(formatEntryDate(new Date(Number.NaN)), null);
});

test("prefers the publish date over the creation date", () => {
  assert.equal(
    entryDisplayDate({
      createdAt: new Date("2026-01-01T00:00:00Z"),
      publishedAt: new Date("2026-12-17T00:00:00Z"),
    }),
    "Dec 17, 2026"
  );
  assert.equal(
    entryDisplayDate({
      createdAt: new Date("2026-01-01T00:00:00Z"),
      publishedAt: null,
    }),
    "Jan 1, 2026"
  );
});

test("labels an entry updated after publishing", () => {
  assert.equal(
    entryUpdatedDate({
      createdAt: new Date("2026-01-01T00:00:00Z"),
      publishedAt: new Date("2026-06-01T00:00:00Z"),
      updatedAt: new Date("2026-12-17T10:00:00Z"),
    }),
    "Dec 17, 2026"
  );
  assert.equal(
    entryUpdatedDate({
      createdAt: new Date("2026-01-01T00:00:00Z"),
      publishedAt: new Date("2026-12-17T10:00:00Z"),
      updatedAt: new Date("2026-12-17T10:00:00Z"),
    }),
    null
  );
});

test("flattens terms across vocabularies", () => {
  const entry = {
    terms: {
      tags: [{ label: "astro" }],
      topics: [{ label: "cms" }, { label: "web" }],
    },
  } as unknown as Parameters<typeof entryTerms>[0];

  assert.deepEqual(
    entryTerms(entry).map((term) => term.label),
    ["astro", "cms", "web"]
  );
  assert.deepEqual(entryTerms({}), []);
  assert.deepEqual(entryTerms(null), []);
});

test("selects only featured entries that have a slug", () => {
  const entries = [
    fakeEntry("kept", true),
    fakeEntry(null, true),
    fakeEntry("not-featured", false),
    fakeEntry("no-flag"),
    fakeEntry("null-flag", null),
  ];
  assert.deepEqual(
    selectFeatured(entries).map((entry) => entry.data.slug),
    ["kept"]
  );
});

test("caps featured entries at the limit", () => {
  const entries = Array.from({ length: 7 }, (_, index) =>
    fakeEntry(`entry-${index}`, true)
  );
  assert.equal(selectFeatured(entries).length, 5);
  assert.equal(selectFeatured(entries, 2).length, 2);
});
