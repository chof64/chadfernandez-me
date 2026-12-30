import assert from "node:assert/strict";
import { test } from "node:test";

import { readTimeLabel } from "./reading.ts";

test("estimates minutes at 200 words per minute", () => {
  assert.equal(readTimeLabel("word ".repeat(400)), "2 min");
  assert.equal(readTimeLabel("word ".repeat(200)), "1 min");
});

test("floors at one minute for short or missing content", () => {
  assert.equal(readTimeLabel("hello"), "1 min");
  assert.equal(readTimeLabel(""), "1 min");
  assert.equal(readTimeLabel(null), "1 min");
  assert.equal(readTimeLabel(undefined), "1 min");
});
