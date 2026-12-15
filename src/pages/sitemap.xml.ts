import type { APIRoute } from "astro";
import { getSiteSettings } from "emdash";
import { GET as getEmDashSitemapIndex } from "emdash/internal/routes/sitemap.xml";
import {
  CUSTOM_SITEMAP_ROUTES,
  mergeSitemapIndexXml,
  normalizeSiteUrl,
  STATIC_SITEMAP_PATH,
} from "~/lib/sitemap";

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const { locals, site, url } = context;

  let configuredUrl: string | undefined;
  if (locals.emdash) {
    try {
      const settings = await getSiteSettings();
      configuredUrl = settings.url;
    } catch {
      // Fall back to Astro.site / request origin when CMS settings are unavailable.
    }
  }

  let emdashXml: string | null = null;
  if (locals.emdash?.db) {
    try {
      const emdashResponse = await getEmDashSitemapIndex(context);
      if (emdashResponse.ok) {
        emdashXml = await emdashResponse.text();
      }
    } catch {
      // Serve custom sitemaps even if EmDash collection lookup fails.
    }
  }

  const siteUrl = normalizeSiteUrl(configuredUrl || (site ?? url).origin);
  const extraSitemaps =
    CUSTOM_SITEMAP_ROUTES.length > 0
      ? [`${siteUrl}${STATIC_SITEMAP_PATH}`]
      : [];
  const xml = mergeSitemapIndexXml(emdashXml, extraSitemaps);

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
