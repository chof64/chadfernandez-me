import type { APIRoute } from "astro";
import { getSiteSettings } from "emdash";
import {
  buildUrlsetXml,
  CUSTOM_SITEMAP_ROUTES,
  normalizeSiteUrl,
} from "~/lib/sitemap";

export const prerender = false;

export const GET: APIRoute = async ({ locals, site, url }) => {
  let configuredUrl: string | undefined;
  if (locals.emdash) {
    try {
      const settings = await getSiteSettings();
      configuredUrl = settings.url;
    } catch {
      // Fall back to Astro.site / request origin when CMS settings are unavailable.
    }
  }

  const siteUrl = normalizeSiteUrl(configuredUrl || (site ?? url).origin);
  const xml = buildUrlsetXml(siteUrl, CUSTOM_SITEMAP_ROUTES);

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
