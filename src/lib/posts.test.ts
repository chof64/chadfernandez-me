import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPostDate, postDisplayDate } from "./posts.ts";

test("formats CMS dates as short US dates", () => {
  assert.equal(
    formatPostDate(new Date("2026-12-17T10:00:00Z")),
    "Dec 17, 2026"
  );
  assert.equal(formatPostDate("2026-01-05T00:00:00Z"), "Jan 5, 2026");
});

test("returns null for missing or invalid dates", () => {
  assert.equal(formatPostDate(null), null);
  assert.equal(formatPostDate(undefined), null);
  assert.equal(formatPostDate("not-a-date"), null);
  assert.equal(formatPostDate(new Date(Number.NaN)), null);
});

test("prefers the publish date over the creation date", () => {
  assert.equal(
    postDisplayDate({
      createdAt: new Date("2026-01-01T00:00:00Z"),
      publishedAt: new Date("2026-12-17T00:00:00Z"),
    }),
    "Dec 17, 2026"
  );
  assert.equal(
    postDisplayDate({
      createdAt: new Date("2026-01-01T00:00:00Z"),
      publishedAt: null,
    }),
    "Jan 1, 2026"
  );
});
