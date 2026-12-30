const CONTRIBUTIONS_API_URL =
  "https://github-contributions-api.jogruber.de/v4/chof64?y=last";
const CONTRIBUTIONS_TIMEOUT_MS = 4000;

/** How long a cached payload counts as fresh (12 hours). */
export const CONTRIBUTIONS_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

/**
 * How long Cloudflare's Cache API retains the cached payload (7 days).
 * Longer than CONTRIBUTIONS_CACHE_TTL_MS so stale entries stay readable
 * while a background refresh runs.
 */
export const CONTRIBUTIONS_STORE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export interface Contribution {
  count: number;
  date: string;
  level: number;
}

const monthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});

export const dateFromIso = (date: string) => new Date(`${date}T00:00:00Z`);

const dayFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export const contributionDayLabel = (date: string, count: number) =>
  `${count} ${count === 1 ? "contribution" : "contributions"} on ${dayFormatter.format(dateFromIso(date))}`;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/u;

const isValidIsoDate = (value: string) => {
  if (!ISO_DATE.test(value)) {
    return false;
  }

  const parsed = dateFromIso(value);
  return (
    !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value)
  );
};

export const isContribution = (value: unknown): value is Contribution => {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.date === "string" &&
    isValidIsoDate(record.date) &&
    typeof record.count === "number" &&
    Number.isInteger(record.count) &&
    record.count >= 0 &&
    typeof record.level === "number" &&
    Number.isInteger(record.level) &&
    record.level >= 0 &&
    record.level <= 4
  );
};

export const parseContributionsPayload = (
  payload: unknown
): Contribution[] | null => {
  if (typeof payload !== "object" || payload === null) {
    return null;
  }

  const { contributions } = payload as { contributions?: unknown };

  if (
    !Array.isArray(contributions) ||
    contributions.length === 0 ||
    !contributions.every(isContribution)
  ) {
    return null;
  }

  return contributions;
};

export const fetchGitHubContributions = async (
  fetchImpl: typeof fetch = fetch
): Promise<Contribution[] | null> => {
  try {
    const response = await fetchImpl(CONTRIBUTIONS_API_URL, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(CONTRIBUTIONS_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error(`[github] Contributions API returned ${response.status}`);
      return null;
    }

    const contributions = parseContributionsPayload(await response.json());
    if (!contributions) {
      console.error("[github] Contributions API returned an invalid payload");
    }

    return contributions;
  } catch (error) {
    console.error("[github] Failed to fetch contributions:", error);
    return null;
  }
};

/** Minimal key/value store for the cached payload (backs onto Cache API). */
export interface ContributionsStore {
  load: () => Promise<unknown>;
  save: (payload: {
    contributions: Contribution[];
    fetchedAt: number;
  }) => Promise<void>;
}

/** ContributionsStore backed by a Cache API cache (e.g. caches.default). */
export const createContributionsStore = (cache: Cache): ContributionsStore => {
  const key = new Request(CONTRIBUTIONS_API_URL);
  return {
    load: async () => {
      const hit = await cache.match(key);
      return hit ? await hit.json() : null;
    },
    save: async (payload) => {
      await cache.put(
        key,
        Response.json(payload, {
          headers: {
            "Cache-Control": `public, max-age=${CONTRIBUTIONS_STORE_MAX_AGE_SECONDS}`,
          },
        })
      );
    },
  };
};

/**
 * Store backed by the Workers Cache API, or null where it is missing
 * (local dev falls back to a direct fetch).
 */
export const getContributionsStore = (): ContributionsStore | null => {
  if (typeof caches === "undefined") {
    return null;
  }
  const storage = caches as CacheStorage & { default?: Cache };
  return storage.default ? createContributionsStore(storage.default) : null;
};

interface CachedContributions {
  contributions: Contribution[];
  fetchedAt: number;
}

const isCachedContributions = (
  value: unknown
): value is CachedContributions => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return (
    typeof (value as { fetchedAt?: unknown }).fetchedAt === "number" &&
    parseContributionsPayload(value) !== null
  );
};

export interface CachedContributionsDeps {
  fetchImpl?: typeof fetch;
  now?: () => number;
  /** Nullish when no cache exists (local dev): fetches directly. */
  store?: ContributionsStore | null;
  waitUntil?: (promise: Promise<unknown>) => void;
}

/**
 * Cache-first contributions with stale-while-revalidate: fresh cache is
 * served without fetching, stale cache is served while a refresh runs in
 * the background, and a miss fetches inline. A failed refresh keeps the
 * previous entry, so a stale grid beats an empty one.
 */
export const fetchCachedGitHubContributions = async (
  deps: CachedContributionsDeps = {}
): Promise<Contribution[] | null> => {
  const now = deps.now ?? Date.now;
  const store = deps.store ?? null;

  const refresh = async (): Promise<Contribution[] | null> => {
    const contributions = await fetchGitHubContributions(deps.fetchImpl);
    if (contributions && store) {
      try {
        await store.save({ contributions, fetchedAt: now() });
      } catch (error) {
        console.error("[github] Failed to cache contributions:", error);
      }
    }
    return contributions;
  };

  if (!store) {
    return refresh();
  }

  let cached: CachedContributions | null = null;
  try {
    const raw = await store.load();
    if (isCachedContributions(raw)) {
      cached = raw;
    }
  } catch (error) {
    console.error("[github] Failed to read cached contributions:", error);
  }

  if (!cached) {
    return refresh();
  }
  if (now() - cached.fetchedAt < CONTRIBUTIONS_CACHE_TTL_MS) {
    return cached.contributions;
  }

  const pending = refresh();
  if (deps.waitUntil) {
    deps.waitUntil(pending);
  } else {
    pending.catch(() => {
      // Background refresh failed; stale data was already returned above.
    });
  }
  return cached.contributions;
};

export const toWeeks = (contributions: Contribution[]) => {
  const [first] = contributions;

  if (!first) {
    throw new Error("Missing contribution data");
  }

  const leadingDays = dateFromIso(first.date).getUTCDay();
  const days: (Contribution | null)[] = [
    ...Array.from({ length: leadingDays }, () => null),
    ...contributions,
  ];
  const weeks: (Contribution | null)[][] = [];

  for (let index = 0; index < days.length; index += 7) {
    weeks.push(days.slice(index, index + 7));
  }

  return weeks;
};

const MIN_MONTH_LABEL_COLUMNS = 2;

export const getMonthLabels = (weeks: (Contribution | null)[][]) => {
  const labels: { label: string; start: number; end: number }[] = [];

  for (const [index, week] of weeks.entries()) {
    const day = week.findLast(
      (contribution): contribution is Contribution => contribution !== null
    );

    if (!day) {
      continue;
    }

    const label = monthFormatter.format(dateFromIso(day.date));
    const previous = labels.at(-1);

    if (previous?.label === label) {
      previous.end = index + 1;
    } else {
      labels.push({ label, start: index, end: index + 1 });
    }
  }

  const current = labels.at(-1);
  const previous = labels.at(-2);

  if (current && current.end - current.start < MIN_MONTH_LABEL_COLUMNS) {
    current.start = Math.max(0, current.end - MIN_MONTH_LABEL_COLUMNS);
    if (previous) {
      previous.end = current.start;
    }
  }

  return labels.filter(
    ({ start, end }) => end - start >= MIN_MONTH_LABEL_COLUMNS
  );
};

/** Largest scroll offset at or before maxScroll that lands on a cell edge. */
export const alignScrollToCell = (
  maxScroll: number,
  contentOffset: number,
  pitch: number
) => {
  if (!(pitch > 0)) {
    return Math.max(0, maxScroll);
  }

  return Math.max(
    0,
    contentOffset + Math.floor((maxScroll - contentOffset) / pitch) * pitch
  );
};
