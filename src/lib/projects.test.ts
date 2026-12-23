import assert from "node:assert/strict";
import { test } from "node:test";
import { formatProjectDate, projectDisplayDate } from "./projects.ts";

test("formats CMS dates as short US dates", () => {
  assert.equal(
    formatProjectDate(new Date("2026-12-17T10:00:00Z")),
    "Dec 17, 2026"
  );
  assert.equal(formatProjectDate("2026-01-05T00:00:00Z"), "Jan 5, 2026");
});

test("returns null for missing or invalid dates", () => {
  assert.equal(formatProjectDate(null), null);
  assert.equal(formatProjectDate(undefined), null);
  assert.equal(formatProjectDate("not-a-date"), null);
  assert.equal(formatProjectDate(new Date(Number.NaN)), null);
});

test("prefers the publish date over the creation date", () => {
  assert.equal(
    projectDisplayDate({
      createdAt: new Date("2026-01-01T00:00:00Z"),
      publishedAt: new Date("2026-12-17T00:00:00Z"),
    }),
    "Dec 17, 2026"
  );
  assert.equal(
    projectDisplayDate({
      createdAt: new Date("2026-01-01T00:00:00Z"),
      publishedAt: null,
    }),
    "Jan 1, 2026"
  );
});
