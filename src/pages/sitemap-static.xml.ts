import type { APIRoute } from "astro";

import { getSafeSiteSettings, resolveEmDashSiteUrl } from "~/lib/site-settings";
import { buildUrlsetXml, CUSTOM_SITEMAP_ROUTES } from "~/lib/sitemap";

export const prerender = false;

export const GET: APIRoute = async ({ cache, locals, site, url }) => {
  const headers = new Headers({
    "Content-Type": "application/xml; charset=utf-8",
  });
  const settings = await getSafeSiteSettings(locals, cache, headers);
  const siteUrl = resolveEmDashSiteUrl(settings, locals, site ?? url);
  const xml = buildUrlsetXml(siteUrl, CUSTOM_SITEMAP_ROUTES);

  if (!headers.has("Cache-Control")) {
    headers.set(
      "Cache-Control",
      "public, max-age=43200, stale-while-revalidate=86400"
    );
  }

  return new Response(xml, { status: 200, headers });
};
