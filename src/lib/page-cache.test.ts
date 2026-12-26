import assert from "node:assert/strict";
import { test } from "node:test";
import type { APIContext } from "astro";
import {
  DEGRADED_CACHE_CONTROL,
  PAGE_CACHE_CONTROL,
  setPageCacheHeaders,
} from "./page-cache.ts";

const fakeCache = (enabled = true) => {
  const calls: unknown[] = [];
  const cache = {
    enabled,
    set: (input: unknown) => {
      calls.push(input);
    },
  } as unknown as APIContext["cache"];
  return { cache, calls };
};

test("caches a successful page render", () => {
  const headers = new Headers();
  const { cache, calls } = fakeCache();

  setPageCacheHeaders({ cache, failed: false, headers });

  assert.equal(headers.get("Cache-Control"), PAGE_CACHE_CONTROL);
  assert.deepEqual(calls, []);
});

test("disables caching for failures and previews", () => {
  const failedHeaders = new Headers();
  setPageCacheHeaders({ failed: true, headers: failedHeaders });
  assert.equal(failedHeaders.get("Cache-Control"), "no-store");

  const previewHeaders = new Headers();
  setPageCacheHeaders({
    failed: false,
    headers: previewHeaders,
    preview: true,
  });
  assert.equal(previewHeaders.get("Cache-Control"), "no-store");
});

test("caches a degraded page briefly at the edge", () => {
  const headers = new Headers();
  const { cache, calls } = fakeCache();

  setPageCacheHeaders({ cache, degraded: true, failed: false, headers });

  assert.equal(headers.get("Cache-Control"), DEGRADED_CACHE_CONTROL);
  assert.deepEqual(calls, [{ maxAge: 60, swr: 0 }]);
});

test("skips the header for logged-in viewers, staging, and preset headers", () => {
  const userHeaders = new Headers();
  setPageCacheHeaders({ failed: false, headers: userHeaders, user: {} });
  assert.equal(userHeaders.has("Cache-Control"), false);

  const stagingHeaders = new Headers();
  setPageCacheHeaders({
    failed: false,
    headers: stagingHeaders,
    staging: true,
  });
  assert.equal(stagingHeaders.has("Cache-Control"), false);

  const presetHeaders = new Headers({ "Cache-Control": "no-store" });
  setPageCacheHeaders({ failed: false, headers: presetHeaders });
  assert.equal(presetHeaders.get("Cache-Control"), "no-store");
});
