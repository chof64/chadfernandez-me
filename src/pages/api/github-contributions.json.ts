import type { APIRoute } from "astro";
import { GITHUB_USERNAME, isContribution } from "~/lib/contributions";

export const prerender = false;

const UPSTREAM_URL = `https://github-contributions-api.jogruber.de/v4/${GITHUB_USERNAME}?y=last`;
const UPSTREAM_TIMEOUT_MS = 8000;
const BROWSER_CACHE_CONTROL =
  "public, max-age=1800, stale-while-revalidate=86400";

const errorResponse = (cache?: Parameters<APIRoute>[0]["cache"]) => {
  if (cache?.enabled) {
    cache.set(false);
  }

  return new Response(
    JSON.stringify({ error: "Contribution activity unavailable" }),
    {
      status: 502,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    }
  );
};

export const GET: APIRoute = async ({ cache }) => {
  try {
    const response = await fetch(UPSTREAM_URL, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!response.ok) {
      return errorResponse(cache);
    }

    const payload = (await response.json()) as { contributions?: unknown };

    if (
      !Array.isArray(payload.contributions) ||
      payload.contributions.length === 0 ||
      !payload.contributions.every(isContribution)
    ) {
      return errorResponse(cache);
    }

    return new Response(
      JSON.stringify({ contributions: payload.contributions }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": BROWSER_CACHE_CONTROL,
        },
      }
    );
  } catch {
    return errorResponse(cache);
  }
};
