import type { APIRoute } from "astro";
import { GET as getEmDashSitemapIndex } from "emdash/internal/routes/sitemap.xml";

import { getSafeSiteSettings, resolveEmDashSiteUrl } from "~/lib/site-settings";
import {
  CUSTOM_SITEMAP_ROUTES,
  mergeSitemapIndexXml,
  STATIC_SITEMAP_PATH,
} from "~/lib/sitemap";

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const { cache, locals, site, url } = context;
  const headers = new Headers({
    "Content-Type": "application/xml; charset=utf-8",
  });
  const settings = await getSafeSiteSettings(locals, cache, headers);

  let emdashXml: string | null = null;
  if (locals.emdash?.db) {
    try {
      const emdashResponse = await getEmDashSitemapIndex(context);
      if (emdashResponse.ok) {
        emdashXml = await emdashResponse.text();
      } else {
        console.error(
          `[sitemap] EmDash sitemap index returned ${emdashResponse.status}`
        );
      }
    } catch (error) {
      console.error("[sitemap] Failed to load EmDash sitemap index:", error);
    }
  }

  const isDegraded = emdashXml === null;
  const noStore =
    isDegraded ||
    Boolean(settings.staging) ||
    (headers.get("Cache-Control")?.includes("no-store") ?? false);
  if (noStore) {
    if (cache?.enabled) {
      cache.set(false);
    }
    headers.set("Cache-Control", "no-store");
  } else {
    headers.set(
      "Cache-Control",
      "public, max-age=43200, stale-while-revalidate=86400"
    );
  }

  const siteUrl = resolveEmDashSiteUrl(settings, locals, site ?? url);
  const extraSitemaps =
    CUSTOM_SITEMAP_ROUTES.length > 0
      ? [`${siteUrl}${STATIC_SITEMAP_PATH}`]
      : [];
  const xml = mergeSitemapIndexXml(emdashXml, extraSitemaps);

  return new Response(xml, { status: 200, headers });
};
