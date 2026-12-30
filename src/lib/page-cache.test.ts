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

test("disables caching for failures, previews, and staging even when signed in", () => {
  const failedHeaders = new Headers();
  const failedCache = fakeCache();
  setPageCacheHeaders({
    cache: failedCache.cache,
    failed: true,
    headers: failedHeaders,
    user: { id: "admin" },
  });
  assert.equal(failedHeaders.get("Cache-Control"), "no-store");
  assert.deepEqual(failedCache.calls, [false]);

  const previewHeaders = new Headers({ "Cache-Control": "public, max-age=60" });
  const previewCache = fakeCache();
  setPageCacheHeaders({
    cache: previewCache.cache,
    failed: false,
    headers: previewHeaders,
    preview: true,
    user: { id: "admin" },
  });
  assert.equal(previewHeaders.get("Cache-Control"), "no-store");
  assert.deepEqual(previewCache.calls, [false]);

  const stagingHeaders = new Headers();
  const stagingCache = fakeCache();
  setPageCacheHeaders({
    cache: stagingCache.cache,
    failed: false,
    headers: stagingHeaders,
    staging: true,
    user: { id: "admin" },
  });
  assert.equal(stagingHeaders.get("Cache-Control"), "no-store");
  assert.deepEqual(stagingCache.calls, [false]);
});

test("caches a degraded page briefly at the edge without overriding no-store", () => {
  const headers = new Headers();
  const { cache, calls } = fakeCache();

  setPageCacheHeaders({ cache, degraded: true, failed: false, headers });

  assert.equal(headers.get("Cache-Control"), DEGRADED_CACHE_CONTROL);
  assert.deepEqual(calls, [{ maxAge: 60, swr: 0 }]);

  const signedInHeaders = new Headers();
  const signedInCache = fakeCache();
  setPageCacheHeaders({
    cache: signedInCache.cache,
    degraded: true,
    failed: false,
    headers: signedInHeaders,
    user: { id: "admin" },
  });
  assert.equal(signedInHeaders.has("Cache-Control"), false);
  assert.deepEqual(signedInCache.calls, [{ maxAge: 60, swr: 0 }]);

  const noStoreHeaders = new Headers({ "Cache-Control": "no-store" });
  const noStoreCache = fakeCache();
  setPageCacheHeaders({
    cache: noStoreCache.cache,
    degraded: true,
    failed: false,
    headers: noStoreHeaders,
  });
  assert.equal(noStoreHeaders.get("Cache-Control"), "no-store");
  assert.deepEqual(noStoreCache.calls, [false]);
});

test("revalidates 404 responses in browsers while keeping edge cache tags", () => {
  const headers = new Headers();
  const { cache, calls } = fakeCache();

  setPageCacheHeaders({ cache, failed: false, headers, notFound: true });

  assert.equal(headers.get("Cache-Control"), DEGRADED_CACHE_CONTROL);
  assert.deepEqual(calls, []);
});

test("skips the header for logged-in viewers and enforces preset no-store", () => {
  const userHeaders = new Headers();
  const userCache = fakeCache();
  setPageCacheHeaders({
    cache: userCache.cache,
    failed: false,
    headers: userHeaders,
    user: {},
  });
  assert.equal(userHeaders.has("Cache-Control"), false);
  assert.deepEqual(userCache.calls, []);

  const presetHeaders = new Headers({ "Cache-Control": "no-store" });
  const presetCache = fakeCache();
  setPageCacheHeaders({
    cache: presetCache.cache,
    failed: false,
    headers: presetHeaders,
  });
  assert.equal(presetHeaders.get("Cache-Control"), "no-store");
  assert.deepEqual(presetCache.calls, [false]);
});
