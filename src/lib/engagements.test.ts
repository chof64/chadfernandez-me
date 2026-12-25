import assert from "node:assert/strict";
import { test } from "node:test";
import { engagementDisplayDate, formatEngagementDate } from "./engagements.ts";

test("formats CMS dates as short US dates", () => {
  assert.equal(
    formatEngagementDate(new Date("2026-12-17T10:00:00Z")),
    "Dec 17, 2026"
  );
  assert.equal(formatEngagementDate("2026-01-05T00:00:00Z"), "Jan 5, 2026");
});

test("returns null for missing or invalid dates", () => {
  assert.equal(formatEngagementDate(null), null);
  assert.equal(formatEngagementDate(undefined), null);
  assert.equal(formatEngagementDate("not-a-date"), null);
  assert.equal(formatEngagementDate(new Date(Number.NaN)), null);
});

test("prefers the publish date over the creation date", () => {
  assert.equal(
    engagementDisplayDate({
      createdAt: new Date("2026-01-01T00:00:00Z"),
      publishedAt: new Date("2026-12-17T00:00:00Z"),
    }),
    "Dec 17, 2026"
  );
  assert.equal(
    engagementDisplayDate({
      createdAt: new Date("2026-01-01T00:00:00Z"),
      publishedAt: null,
    }),
    "Jan 1, 2026"
  );
});
