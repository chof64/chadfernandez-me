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
  preview?: boolean;
  staging?: boolean;
  user?: unknown;
}

/**
 * Set the browser Cache-Control header for a public page. Skips when a
 * header is already set (staging and load failures set `no-store`
 * earlier), and for logged-in viewers.
 *
 * Note: skipping the header for logged-in viewers does not stop edge
 * caching — data loaders merge their cache tags before this runs. That is
 * safe today because nothing rendered is personalized.
 */
export function setPageCacheHeaders({
  cache,
  degraded = false,
  failed,
  headers,
  preview = false,
  staging = false,
  user,
}: PageCacheOptions): void {
  if (user || staging || headers.has("Cache-Control")) {
    return;
  }
  if (failed || preview) {
    headers.set("Cache-Control", "no-store");
    return;
  }
  if (degraded) {
    if (cache?.enabled) {
      cache.set({ maxAge: 60, swr: 0 });
    }
    headers.set("Cache-Control", DEGRADED_CACHE_CONTROL);
    return;
  }
  headers.set("Cache-Control", PAGE_CACHE_CONTROL);
}
