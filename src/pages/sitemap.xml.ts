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
  const { cache, locals, url } = context;
  const settings = await getSafeSiteSettings(locals, cache);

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
  if (isDegraded && cache?.enabled) {
    cache.set(false);
  }

  const siteUrl = resolveEmDashSiteUrl(settings, locals, url);
  const extraSitemaps =
    CUSTOM_SITEMAP_ROUTES.length > 0
      ? [`${siteUrl}${STATIC_SITEMAP_PATH}`]
      : [];
  const xml = mergeSitemapIndexXml(emdashXml, extraSitemaps);

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control":
        isDegraded || settings.staging ? "no-store" : "public, max-age=3600",
    },
  });
};
