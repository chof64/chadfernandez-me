import assert from "node:assert/strict";
import { test } from "node:test";
import type { Contribution, ContributionsStore } from "./contributions.ts";
import {
  alignScrollToCell,
  CONTRIBUTIONS_CACHE_TTL_MS,
  contributionDayLabel,
  createContributionsStore,
  dateFromIso,
  fetchCachedGitHubContributions,
  fetchGitHubContributions,
  getContributionsStore,
  getMonthLabels,
  isContribution,
  parseContributionsPayload,
  toWeeks,
} from "./contributions.ts";

const DAY = 86_400_000;

const weeksEnding = (end: string): (Contribution | null)[][] => {
  const last = dateFromIso(end);
  const lastSunday = new Date(last.getTime() - last.getUTCDay() * DAY);
  const weeks: (Contribution | null)[][] = [];

  for (let week = 52; week >= 0; week -= 1) {
    const days: (Contribution | null)[] = [];

    for (let day = 0; day < 7; day += 1) {
      const date = new Date(lastSunday.getTime() - week * 7 * DAY + day * DAY);

      days.push(
        date > last
          ? null
          : { count: 1, date: date.toISOString().slice(0, 10), level: 1 }
      );
    }

    weeks.push(days);
  }

  return weeks;
};

const assertLabels = (weeks: (Contribution | null)[][], month: string) => {
  const labels = getMonthLabels(weeks);
  const last = labels.at(-1);

  assert.ok(last);
  assert.equal(last.label, month);
  assert.ok(last.end - last.start >= 2);

  for (const [index, label] of labels.entries()) {
    const previous = labels[index - 1];

    assert.ok(label.end - label.start >= 2);
    if (previous) {
      assert.equal(label.start, previous.end);
    }
  }
};

test("keeps the current month label when it has one week", () => {
  assertLabels(weeksEnding("2026-12-03"), "Dec");
});

test("keeps the current month label when it has two weeks", () => {
  assertLabels(weeksEnding("2026-11-14"), "Nov");
});

test("aligns a Monday-first payload to Sunday columns", () => {
  const contributions = [
    "2026-11-09",
    "2026-11-10",
    "2026-11-11",
    "2026-11-12",
    "2026-11-13",
    "2026-11-14",
    "2026-11-15",
  ].map((date) => ({ count: 1, date, level: 1 }));
  const weeks = toWeeks(contributions);

  assert.equal(weeks.length, 2);
  assert.equal(weeks[0]?.[0], null);
  assert.equal(weeks[0]?.[1]?.date, "2026-11-09");
  assert.equal(weeks[1]?.[0]?.date, "2026-11-15");
  assert.equal(weeks[1]?.length, 1);
});

test("keeps a 371-day payload as 53 weeks", () => {
  const contributions = Array.from({ length: 371 }, (_, index) => ({
    count: 0,
    date: new Date(Date.UTC(2025, 10, 9) + index * DAY)
      .toISOString()
      .slice(0, 10),
    level: 0,
  }));
  const weeks = toWeeks(contributions);

  assert.equal(weeks.length, 53);
  assert.equal(weeks[0]?.[0]?.date, "2025-11-09");
  assert.equal(weeks[52]?.[6]?.date, "2026-11-14");
});

test("rejects an invalid contribution level or calendar date", () => {
  assert.equal(
    isContribution({ count: 1, date: "2026-11-09", level: 5 }),
    false
  );
  assert.equal(
    isContribution({ count: 1, date: "2026-99-99", level: 1 }),
    false
  );
  assert.equal(
    isContribution({ count: 1, date: "2026-02-31", level: 1 }),
    false
  );
});

test("aligns initial scroll to a week boundary", () => {
  assert.equal(alignScrollToCell(272, 4, 13), 264);
  assert.equal(alignScrollToCell(264, 4, 13), 264);
  assert.equal(alignScrollToCell(0, 4, 13), 0);
  assert.equal(alignScrollToCell(2, 4, 13), 0);
  assert.equal(alignScrollToCell(272, 4, 0), 272);
});

test("formats a contribution day label", () => {
  assert.equal(
    contributionDayLabel("2026-11-10", 2),
    "2 contributions on Nov 10, 2026"
  );
  assert.equal(
    contributionDayLabel("2026-11-10", 1),
    "1 contribution on Nov 10, 2026"
  );
});

test("parses valid contribution payloads and rejects invalid ones", () => {
  const valid = [{ count: 3, date: "2026-11-10", level: 2 }];

  assert.deepEqual(parseContributionsPayload({ contributions: valid }), valid);
  assert.equal(parseContributionsPayload({ contributions: [] }), null);
  assert.equal(parseContributionsPayload(null), null);
  assert.equal(
    parseContributionsPayload({
      contributions: [{ count: -1, date: "2026-11-10", level: 0 }],
    }),
    null
  );
});

test("fetches GitHub contributions and returns null on failure", async () => {
  const valid = [{ count: 1, date: "2026-11-10", level: 1 }];
  const okFetch = (() =>
    Promise.resolve(
      new Response(JSON.stringify({ contributions: valid }), { status: 200 })
    )) as unknown as typeof fetch;
  const failFetch = (() =>
    Promise.resolve(
      new Response("error", { status: 503 })
    )) as unknown as typeof fetch;
  const throwFetch = (() =>
    Promise.reject(new Error("timeout"))) as unknown as typeof fetch;

  assert.deepEqual(await fetchGitHubContributions(okFetch), valid);
  assert.equal(await fetchGitHubContributions(failFetch), null);
  assert.equal(await fetchGitHubContributions(throwFetch), null);
});

const stubFetch = (contributions: Contribution[]): typeof fetch =>
  (() =>
    Promise.resolve(
      new Response(JSON.stringify({ contributions }), { status: 200 })
    )) as unknown as typeof fetch;

const memoryStore = (initial: unknown = null) => {
  let value = initial;
  const store: ContributionsStore = {
    load: async () => value,
    save: (payload) => {
      value = payload;
      return Promise.resolve();
    },
  };
  return { store, peek: () => value };
};

const NOW = Date.UTC(2026, 11, 17);
const freshEntry = (contributions: Contribution[]) => ({
  contributions,
  fetchedAt: NOW,
});
const staleEntry = (contributions: Contribution[]) => ({
  contributions,
  fetchedAt: NOW - CONTRIBUTIONS_CACHE_TTL_MS - 1,
});

test("serves fresh cache without fetching", async () => {
  const cached = [{ count: 1, date: "2026-11-10", level: 1 }];
  const { store } = memoryStore(freshEntry(cached));
  const noFetch = (() => {
    throw new Error("must not fetch");
  }) as unknown as typeof fetch;

  assert.deepEqual(
    await fetchCachedGitHubContributions({
      fetchImpl: noFetch,
      now: () => NOW,
      store,
    }),
    cached
  );
});

test("fetches and stores on a cache miss", async () => {
  const valid = [{ count: 2, date: "2026-11-11", level: 2 }];
  const { peek, store } = memoryStore();

  assert.deepEqual(
    await fetchCachedGitHubContributions({
      fetchImpl: stubFetch(valid),
      now: () => NOW,
      store,
    }),
    valid
  );
  assert.deepEqual(peek(), freshEntry(valid));
});

test("serves stale cache while refreshing in the background", async () => {
  const stale = [{ count: 1, date: "2026-11-10", level: 1 }];
  const valid = [{ count: 3, date: "2026-11-12", level: 3 }];
  const { peek, store } = memoryStore(staleEntry(stale));
  const background: Promise<unknown>[] = [];

  assert.deepEqual(
    await fetchCachedGitHubContributions({
      fetchImpl: stubFetch(valid),
      now: () => NOW,
      store,
      waitUntil: (promise) => {
        background.push(promise);
      },
    }),
    stale
  );
  assert.equal(background.length, 1);
  await background[0];
  assert.deepEqual(peek(), { contributions: valid, fetchedAt: NOW });
});

test("keeps stale cache when the refresh fails", async () => {
  const stale = [{ count: 1, date: "2026-11-10", level: 1 }];
  const { peek, store } = memoryStore(staleEntry(stale));
  const failFetch = (() =>
    Promise.resolve(
      new Response("error", { status: 503 })
    )) as unknown as typeof fetch;
  const background: Promise<unknown>[] = [];

  assert.deepEqual(
    await fetchCachedGitHubContributions({
      fetchImpl: failFetch,
      now: () => NOW,
      store,
      waitUntil: (promise) => {
        background.push(promise);
      },
    }),
    stale
  );
  await background[0];
  assert.deepEqual(peek(), staleEntry(stale));
});

test("treats an invalid cache entry as a miss", async () => {
  const valid = [{ count: 1, date: "2026-11-10", level: 1 }];
  const { peek, store } = memoryStore({ contributions: valid });

  assert.deepEqual(
    await fetchCachedGitHubContributions({
      fetchImpl: stubFetch(valid),
      now: () => NOW,
      store,
    }),
    valid
  );
  assert.deepEqual(peek(), freshEntry(valid));
});

test("fetches directly without a store", async () => {
  const valid = [{ count: 1, date: "2026-11-10", level: 1 }];

  assert.deepEqual(
    await fetchCachedGitHubContributions({ fetchImpl: stubFetch(valid) }),
    valid
  );
});

test("has no contributions store outside Workers", () => {
  assert.equal(getContributionsStore(), null);
});

const MAX_AGE_RE = /max-age=(?<seconds>\d+)/u;

const fakeCache = () => {
  const entries = new Map<string, Response>();
  return {
    match: async (key: Request) => entries.get(key.url)?.clone() ?? null,
    put: (key: Request, response: Response) => {
      // Match Cloudflare Workers Cache API: silently ignore responses without
      // a positive Cache-Control max-age.
      const match = MAX_AGE_RE.exec(
        response.headers.get("Cache-Control") ?? ""
      );
      if (Number(match?.groups?.seconds) > 0) {
        entries.set(key.url, response.clone());
      }
      return Promise.resolve();
    },
  } as unknown as Cache;
};

test("round-trips the cache through the Cache API store", async () => {
  const valid = [{ count: 1, date: "2026-11-10", level: 1 }];
  const store = createContributionsStore(fakeCache());
  const noFetch = (() => {
    throw new Error("must not fetch");
  }) as unknown as typeof fetch;

  assert.deepEqual(
    await fetchCachedGitHubContributions({
      fetchImpl: stubFetch(valid),
      now: () => NOW,
      store,
    }),
    valid
  );
  assert.deepEqual(
    await fetchCachedGitHubContributions({
      fetchImpl: noFetch,
      now: () => NOW,
      store,
    }),
    valid
  );
});
