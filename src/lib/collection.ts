import type { APIContext } from "astro";
import type {
  ContentEntry,
  InferCollectionData,
  SelectableReferences,
  SelectedReferences,
  TaxonomyTerm,
} from "emdash";
import { getEmDashCollection, getEmDashEntry } from "emdash";

export type PostData = InferCollectionData<"posts">;
export type PostEntry = ContentEntry<PostData>;
export type ProjectData = InferCollectionData<"projects">;
export type ProjectEntry = ContentEntry<ProjectData>;
export type EngagementData = InferCollectionData<"engagements">;
export type EngagementEntry = ContentEntry<EngagementData>;

export interface EntriesResult<E> {
  entries: E[];
  failed: boolean;
}

export interface EntryResult<E> {
  entry: E | null;
  failed: boolean;
  isPreview: boolean;
}

/** Max featured entries shown on the homepage. */
export const FEATURED_LIMIT = 5;

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

/** Format a CMS date as "Dec 17, 2026", or null when missing/invalid. */
export function formatEntryDate(
  value: Date | string | null | undefined
): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return DATE_FORMAT.format(date);
}

interface DatedEntry {
  createdAt: Date;
  publishedAt: Date | null;
}

/** Display date for an entry: publish date first, then creation date. */
export function entryDisplayDate(entry: DatedEntry): string | null {
  return formatEntryDate(entry.publishedAt ?? entry.createdAt);
}

/** "Updated" label when the entry changed after publishing, else null. */
export function entryUpdatedDate(
  entry: DatedEntry & { updatedAt: Date }
): string | null {
  return entry.updatedAt > (entry.publishedAt ?? entry.createdAt)
    ? formatEntryDate(entry.updatedAt)
    : null;
}

interface RangedEntry {
  end_date?: Date | string | null;
  start_date?: Date | string | null;
}

/**
 * Display date for an entry: a single date when only a start is set,
 * or a "start – end" range when both are set. Null when neither is
 * set (or neither is valid).
 */
export function entryDateRange(entry: RangedEntry): string | null {
  const start = formatEntryDate(entry.start_date);
  const end = formatEntryDate(entry.end_date);
  if (start && end) {
    return `${start} – ${end}`;
  }
  return start ?? end;
}

interface SortableEntry {
  data: {
    createdAt: Date | string;
    end_date?: Date | string | null;
    start_date?: Date | string | null;
  };
}

function sortTimestamp(value: Date | string | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const time = (value instanceof Date ? value : new Date(value)).getTime();
  return Number.isNaN(time) ? null : time;
}

function dateSortKey(entry: SortableEntry): number {
  return (
    sortTimestamp(entry.data.start_date) ??
    sortTimestamp(entry.data.end_date) ??
    sortTimestamp(entry.data.createdAt) ??
    Number.NEGATIVE_INFINITY
  );
}

/**
 * Sort entries newest-first by their start date, falling back to end
 * date, then creation date, when earlier values are missing or
 * invalid. Returns a new array; the input order is unchanged.
 */
export function sortByDateDesc<E extends SortableEntry>(entries: E[]): E[] {
  return entries.toSorted((a, b) => dateSortKey(b) - dateSortKey(a));
}

/** Flatten an entry's taxonomy terms across vocabularies. */
export function entryTerms(
  entry: { terms?: Record<string, TaxonomyTerm[]> } | null | undefined
): TaxonomyTerm[] {
  return entry?.terms ? Object.values(entry.terms).flat() : [];
}

interface FeaturableData {
  featured?: boolean | null;
  slug: string | null;
}

/**
 * Featured entries for the homepage: entries flagged `featured` in the
 * CMS that have a slug, capped at `limit`.
 */
export function selectFeatured<E extends { data: FeaturableData }>(
  entries: E[],
  limit: number = FEATURED_LIMIT
): E[] {
  return entries
    .filter((entry) => Boolean(entry.data.slug) && entry.data.featured === true)
    .slice(0, limit);
}

/**
 * List published entries, newest first. Never throws: on failure it
 * disables the route cache and reports `failed` so pages can render a
 * fallback.
 */
export async function listPublishedEntries<T extends string>(
  collection: T,
  cache?: APIContext["cache"],
  logTag: string = collection
): Promise<EntriesResult<ContentEntry<InferCollectionData<T>>>> {
  try {
    const { cacheHint, entries, error } = await getEmDashCollection(
      collection,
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
    return { failed: false, entries };
  } catch (error) {
    console.error(`[${logTag}] Failed to load ${collection}:`, error);
    if (cache?.enabled) {
      cache.set(false);
    }
    return { failed: true, entries: [] };
  }
}

/**
 * Load one published entry by slug. Preview tokens are honored
 * automatically via request context; callers must not cache preview
 * renders.
 */
export async function getPublishedEntry<
  T extends string,
  // eslint-disable-next-line typescript/ban-types, typescript/no-empty-object-type -- `{}` keeps unrequested references untyped (keyof {} is never), mirroring getEmDashEntry.
  S extends SelectableReferences<T> = {},
>(
  collection: T,
  slug: string,
  cache?: APIContext["cache"],
  options: { entryNoun?: string; logTag?: string; references?: S } = {}
): Promise<
  EntryResult<ContentEntry<InferCollectionData<T>, SelectedReferences<T, S>>>
> {
  const logTag = options.logTag ?? collection;
  const entryNoun = options.entryNoun ?? collection;
  try {
    const { cacheHint, entry, error, isPreview } = await getEmDashEntry(
      collection,
      slug,
      options.references ? { references: options.references } : undefined
    );
    if (error) {
      throw error;
    }
    if (cache?.enabled) {
      cache.set(isPreview ? false : cacheHint);
    }
    return { failed: false, isPreview, entry };
  } catch (error) {
    console.error(`[${logTag}] Failed to load ${entryNoun} "${slug}":`, error);
    if (cache?.enabled) {
      cache.set(false);
    }
    return { failed: true, isPreview: false, entry: null };
  }
}
