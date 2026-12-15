import type { APIRoute } from "astro";
import { getSafeSiteSettings, resolveEmDashSiteUrl } from "~/lib/site-settings";
import { buildUrlsetXml, CUSTOM_SITEMAP_ROUTES } from "~/lib/sitemap";

export const prerender = false;

export const GET: APIRoute = async ({ cache, locals, url }) => {
  const settings = await getSafeSiteSettings(locals, cache);
  const siteUrl = resolveEmDashSiteUrl(settings, locals, url);
  const xml = buildUrlsetXml(siteUrl, CUSTOM_SITEMAP_ROUTES);

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": settings.staging ? "no-store" : "public, max-age=3600",
    },
  });
};
