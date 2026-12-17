import type { APIContext } from "astro";
import {
  type ContentEntry,
  getEmDashCollection,
  getEmDashEntry,
  type InferCollectionData,
} from "emdash";

export type PostData = InferCollectionData<"posts">;
export type PostEntry = ContentEntry<PostData>;

export interface PostListResult {
  failed: boolean;
  posts: PostEntry[];
}

export interface PostResult {
  failed: boolean;
  isPreview: boolean;
  post: PostEntry | null;
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

/** Format a CMS date as "Dec 17, 2026", or null when missing/invalid. */
export function formatPostDate(
  value: Date | string | null | undefined
): string | null {
  if (value == null) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return DATE_FORMAT.format(date);
}

/** Display date for a post: publish date first, then creation date. */
export function postDisplayDate(
  post: Pick<PostData, "createdAt" | "publishedAt">
): string | null {
  return formatPostDate(post.publishedAt ?? post.createdAt);
}

/**
 * List published posts, newest first. Never throws: on failure it disables
 * the route cache and reports `failed` so pages can render a fallback.
 */
export async function listPublishedPosts(
  cache?: APIContext["cache"]
): Promise<PostListResult> {
  try {
    const { cacheHint, entries, error } = await getEmDashCollection("posts", {
      orderBy: { published_at: "desc" },
    });
    if (error) {
      throw error;
    }
    if (cache?.enabled) {
      cache.set(cacheHint);
    }
    return { failed: false, posts: entries };
  } catch (error) {
    console.error("[blog] Failed to load posts:", error);
    if (cache?.enabled) {
      cache.set(false);
    }
    return { failed: true, posts: [] };
  }
}

/**
 * Load one published post by slug. Preview tokens are honored automatically
 * via request context; callers must not cache preview renders.
 */
export async function getPublishedPost(
  slug: string,
  cache?: APIContext["cache"]
): Promise<PostResult> {
  try {
    const { cacheHint, entry, error, isPreview } = await getEmDashEntry(
      "posts",
      slug
    );
    if (error) {
      throw error;
    }
    if (cache?.enabled) {
      cache.set(isPreview ? false : cacheHint);
    }
    return { failed: false, isPreview, post: entry };
  } catch (error) {
    console.error(`[blog] Failed to load post "${slug}":`, error);
    if (cache?.enabled) {
      cache.set(false);
    }
    return { failed: true, isPreview: false, post: null };
  }
}
