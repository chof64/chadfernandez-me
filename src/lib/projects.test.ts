import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatProjectDate,
  type ProjectEntry,
  projectDisplayDate,
  selectFeaturedProjects,
} from "./projects.ts";

function fakeProject(
  slug: string | null,
  featured?: boolean | null
): ProjectEntry {
  return { data: { featured, slug } } as unknown as ProjectEntry;
}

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

test("selects only featured projects that have a slug", () => {
  const projects = [
    fakeProject("kept", true),
    fakeProject(null, true),
    fakeProject("not-featured", false),
    fakeProject("no-flag"),
    fakeProject("null-flag", null),
  ];
  assert.deepEqual(
    selectFeaturedProjects(projects).map((project) => project.data.slug),
    ["kept"]
  );
});

test("caps featured projects at the limit", () => {
  const projects = Array.from({ length: 7 }, (_, index) =>
    fakeProject(`project-${index}`, true)
  );
  assert.equal(selectFeaturedProjects(projects).length, 5);
  assert.equal(selectFeaturedProjects(projects, 2).length, 2);
});
