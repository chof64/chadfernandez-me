import assert from "node:assert/strict";
import { test } from "node:test";

import { findLostSchema } from "./db-seed.mjs";

const seedWith = (collections) => ({ collections });

test("finds collections missing from a fresh export", () => {
  const { lost, lostFields } = findLostSchema(
    seedWith([{ slug: "posts", fields: [] }]),
    seedWith([
      { slug: "posts", fields: [] },
      { slug: "pages", fields: [{ slug: "title" }] },
    ])
  );

  assert.deepEqual(lost, ["pages"]);
  assert.deepEqual(lostFields, ["pages.title"]);
});

test("finds fields missing from a fresh export", () => {
  const { lost, lostFields } = findLostSchema(
    seedWith([{ slug: "posts", fields: [{ slug: "title" }] }]),
    seedWith([
      { slug: "posts", fields: [{ slug: "title" }, { slug: "content" }] },
    ])
  );

  assert.deepEqual(lost, []);
  assert.deepEqual(lostFields, ["posts.content"]);
});

test("reports nothing when the export covers the seed", () => {
  const { lost, lostFields } = findLostSchema(
    seedWith([
      { slug: "posts", fields: [{ slug: "title" }, { slug: "content" }] },
      { slug: "pages", fields: [] },
    ]),
    seedWith([{ slug: "posts", fields: [{ slug: "title" }] }])
  );

  assert.deepEqual(lost, []);
  assert.deepEqual(lostFields, []);
});
