import type { APIContext } from "astro";

export const PAGE_CACHE_CONTROL =
  "public, max-age=300, stale-while-revalidate=86400";
export const DEGRADED_CACHE_CONTROL = "public, max-age=0, must-revalidate";

interface PageCacheOptions {
  cache?: APIContext["cache"];
  /** Partial render (e.g. a failed widget): cache briefly, revalidate now. */
  degraded?: boolean;
  failed: boolean;
  headers: Headers;
  /** Missing entry (404): keep edge cache tags, but make browsers revalidate. */
  notFound?: boolean;
  preview?: boolean;
  staging?: boolean;
  user?: unknown;
}

function disableCachedRoute(cache: APIContext["cache"] | undefined): void {
  if (cache?.enabled) {
    cache.set(false);
  }
}

/**
 * Set the browser Cache-Control header and finalize Astro route caching for a
 * public page.
 *
 * Load failures, draft previews, and staging always disable route caching and
 * emit `no-store` — even for signed-in users — so later components (like
 * Header) and concurrent loaders cannot re-enable caching.
 *
 * For normal pages, skipping the header for signed-in viewers does not stop
 * edge caching; that is safe because public page markup is not personalized.
 */
export function setPageCacheHeaders({
  cache,
  degraded = false,
  failed,
  headers,
  notFound = false,
  preview = false,
  staging = false,
  user,
}: PageCacheOptions): void {
  if (failed || preview || staging) {
    disableCachedRoute(cache);
    headers.set("Cache-Control", "no-store");
    return;
  }
  const noStore = headers.get("Cache-Control")?.includes("no-store") ?? false;
  if (noStore) {
    disableCachedRoute(cache);
    return;
  }
  if (degraded && cache?.enabled) {
    cache.set({ maxAge: 60, swr: 0 });
  }
  if (user || headers.has("Cache-Control")) {
    return;
  }
  if (degraded || notFound) {
    headers.set("Cache-Control", DEGRADED_CACHE_CONTROL);
    return;
  }
  headers.set("Cache-Control", PAGE_CACHE_CONTROL);
}
