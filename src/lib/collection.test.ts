import assert from "node:assert/strict";
import { test } from "node:test";

import {
  entryDateRange,
  entryDisplayDate,
  entryTerms,
  entryUpdatedDate,
  formatEntryDate,
  selectFeatured,
  sortByDateDesc,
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

test("formats a single start date without a range", () => {
  assert.equal(
    entryDateRange({ start_date: new Date("2026-03-14T00:00:00Z") }),
    "Mar 14, 2026"
  );
  assert.equal(
    entryDateRange({
      end_date: null,
      start_date: "2026-03-14T00:00:00Z",
    }),
    "Mar 14, 2026"
  );
});

test("formats start and end dates as a range", () => {
  assert.equal(
    entryDateRange({
      end_date: new Date("2026-06-01T00:00:00Z"),
      start_date: new Date("2026-01-05T00:00:00Z"),
    }),
    "Jan 5, 2026 – Jun 1, 2026"
  );
});

test("returns null when no valid range date is set", () => {
  assert.equal(entryDateRange({}), null);
  assert.equal(entryDateRange({ start_date: null, end_date: null }), null);
  assert.equal(entryDateRange({ start_date: "not-a-date" }), null);
});

test("falls back to the end date when only it is set", () => {
  assert.equal(
    entryDateRange({ end_date: new Date("2026-06-01T00:00:00Z") }),
    "Jun 1, 2026"
  );
});

test("sorts entries by start date, falling back to creation date", () => {
  const entries = [
    { data: { createdAt: new Date("2026-01-01T00:00:00Z") } },
    {
      data: {
        createdAt: new Date("2020-01-01T00:00:00Z"),
        start_date: new Date("2026-03-14T00:00:00Z"),
      },
    },
    {
      data: {
        createdAt: new Date("2026-06-01T00:00:00Z"),
        start_date: new Date("2024-01-01T00:00:00Z"),
      },
    },
    {
      data: {
        createdAt: new Date("2025-05-05T00:00:00Z"),
        start_date: "not a date",
      },
    },
    {
      data: {
        createdAt: new Date("2021-02-02T00:00:00Z"),
        end_date: new Date("2026-02-01T00:00:00Z"),
      },
    },
  ];
  const sorted = sortByDateDesc(entries);
  assert.deepEqual(
    sorted.map((entry) => entry.data.createdAt.toISOString()),
    [
      // Newest start date beats every creation date.
      "2020-01-01T00:00:00.000Z",
      // End date anchors sorting when no start is set.
      "2021-02-02T00:00:00.000Z",
      // No dates: falls back to creation date.
      "2026-01-01T00:00:00.000Z",
      // Invalid start: falls back to creation date.
      "2025-05-05T00:00:00.000Z",
      // Oldest start sorts last despite a newer creation date.
      "2026-06-01T00:00:00.000Z",
    ]
  );
  // The input order is unchanged.
  const [originalFirst] = entries;
  assert.equal(originalFirst?.data.createdAt.getUTCFullYear(), 2026);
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
