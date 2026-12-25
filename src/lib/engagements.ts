import type { APIContext } from "astro";
import {
  type ContentEntry,
  getEmDashCollection,
  getEmDashEntry,
  type InferCollectionData,
  type SelectedReferences,
} from "emdash";

export type EngagementData = InferCollectionData<"engagements">;
export type EngagementEntry = ContentEntry<EngagementData>;
export type EngagementDetailEntry = ContentEntry<
  EngagementData,
  SelectedReferences<"engagements", { projects: true }>
>;

export interface EngagementListResult {
  engagements: EngagementEntry[];
  failed: boolean;
}

export interface EngagementResult {
  engagement: EngagementDetailEntry | null;
  failed: boolean;
  isPreview: boolean;
}

/** Max featured engagements shown on the homepage. */
export const FEATURED_ENGAGEMENTS_LIMIT = 5;

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

/** Format a CMS date as "Dec 17, 2026", or null when missing/invalid. */
export function formatEngagementDate(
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

/** Display date for an engagement: publish date first, then creation date. */
export function engagementDisplayDate(
  engagement: Pick<EngagementData, "createdAt" | "publishedAt">
): string | null {
  return formatEngagementDate(engagement.publishedAt ?? engagement.createdAt);
}

/**
 * Featured engagements for the homepage: entries flagged `featured` in the
 * CMS that have a slug, capped at `limit`.
 */
export function selectFeaturedEngagements(
  engagements: EngagementEntry[],
  limit: number = FEATURED_ENGAGEMENTS_LIMIT
): EngagementEntry[] {
  return engagements
    .filter(
      (engagement) =>
        Boolean(engagement.data.slug) && engagement.data.featured === true
    )
    .slice(0, limit);
}

/**
 * List published engagements, newest first. Never throws: on failure it
 * disables the route cache and reports `failed` so pages can render a
 * fallback.
 */
export async function listPublishedEngagements(
  cache?: APIContext["cache"]
): Promise<EngagementListResult> {
  try {
    const { cacheHint, entries, error } = await getEmDashCollection(
      "engagements",
      {
        orderBy: { published_at: "desc" },
      }
    );
    if (error) {
      throw error;
    }
    if (cache?.enabled) {
      cache.set(cacheHint);
    }
    return { failed: false, engagements: entries };
  } catch (error) {
    console.error("[engagements] Failed to load engagements:", error);
    if (cache?.enabled) {
      cache.set(false);
    }
    return { failed: true, engagements: [] };
  }
}

/**
 * Load one published engagement by slug, with its linked projects.
 * Preview tokens are honored automatically via request context; callers must
 * not cache preview renders.
 */
export async function getPublishedEngagement(
  slug: string,
  cache?: APIContext["cache"]
): Promise<EngagementResult> {
  try {
    const { cacheHint, entry, error, isPreview } = await getEmDashEntry(
      "engagements",
      slug,
      { references: { projects: true } }
    );
    if (error) {
      throw error;
    }
    if (cache?.enabled) {
      cache.set(isPreview ? false : cacheHint);
    }
    return { failed: false, isPreview, engagement: entry };
  } catch (error) {
    console.error(`[engagements] Failed to load engagement "${slug}":`, error);
    if (cache?.enabled) {
      cache.set(false);
    }
    return { failed: true, isPreview: false, engagement: null };
  }
}
