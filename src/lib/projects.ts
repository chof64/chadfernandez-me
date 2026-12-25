import type { APIContext } from "astro";
import {
  type ContentEntry,
  getEmDashCollection,
  getEmDashEntry,
  type InferCollectionData,
  type SelectedReferences,
} from "emdash";

export type ProjectData = InferCollectionData<"projects">;
export type ProjectEntry = ContentEntry<ProjectData>;
export type ProjectDetailEntry = ContentEntry<
  ProjectData,
  SelectedReferences<"projects", { engagements: true }>
>;

export interface ProjectListResult {
  failed: boolean;
  projects: ProjectEntry[];
}

export interface ProjectResult {
  failed: boolean;
  isPreview: boolean;
  project: ProjectDetailEntry | null;
}

/** Max featured projects shown on the homepage. */
export const FEATURED_PROJECTS_LIMIT = 5;

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

/** Format a CMS date as "Dec 17, 2026", or null when missing/invalid. */
export function formatProjectDate(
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

/** Display date for a project: publish date first, then creation date. */
export function projectDisplayDate(
  project: Pick<ProjectData, "createdAt" | "publishedAt">
): string | null {
  return formatProjectDate(project.publishedAt ?? project.createdAt);
}

/**
 * Featured projects for the homepage: entries flagged `featured` in the CMS
 * that have a slug, capped at `limit`.
 */
export function selectFeaturedProjects(
  projects: ProjectEntry[],
  limit: number = FEATURED_PROJECTS_LIMIT
): ProjectEntry[] {
  return projects
    .filter(
      (project) => Boolean(project.data.slug) && project.data.featured === true
    )
    .slice(0, limit);
}

/**
 * List published projects, newest first. Never throws: on failure it disables
 * the route cache and reports `failed` so pages can render a fallback.
 */
export async function listPublishedProjects(
  cache?: APIContext["cache"]
): Promise<ProjectListResult> {
  try {
    const { cacheHint, entries, error } = await getEmDashCollection(
      "projects",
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
    return { failed: false, projects: entries };
  } catch (error) {
    console.error("[projects] Failed to load projects:", error);
    if (cache?.enabled) {
      cache.set(false);
    }
    return { failed: true, projects: [] };
  }
}

/**
 * Load one published project by slug, with its linked engagements.
 * Preview tokens are honored automatically via request context; callers must
 * not cache preview renders.
 */
export async function getPublishedProject(
  slug: string,
  cache?: APIContext["cache"]
): Promise<ProjectResult> {
  try {
    const { cacheHint, entry, error, isPreview } = await getEmDashEntry(
      "projects",
      slug,
      { references: { engagements: true } }
    );
    if (error) {
      throw error;
    }
    if (cache?.enabled) {
      cache.set(isPreview ? false : cacheHint);
    }
    return { failed: false, isPreview, project: entry };
  } catch (error) {
    console.error(`[projects] Failed to load project "${slug}":`, error);
    if (cache?.enabled) {
      cache.set(false);
    }
    return { failed: true, isPreview: false, project: null };
  }
}
