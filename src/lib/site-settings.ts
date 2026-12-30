import type { APIContext } from "astro";
import { getSiteSettingsWithCacheHint } from "emdash";

import { normalizeSiteUrl } from "~/lib/sitemap";

export type SafeSiteSettings = Awaited<
  ReturnType<typeof getSiteSettingsWithCacheHint>
>["data"];

export async function getSafeSiteSettings(
  locals: App.Locals,
  cache?: APIContext["cache"],
  responseHeaders?: Headers
): Promise<SafeSiteSettings> {
  const disableCache = () => {
    if (cache?.enabled) {
      cache.set(false);
    }
    responseHeaders?.set("Cache-Control", "no-store");
  };

  if (!locals.emdash) {
    disableCache();
    return {};
  }

  try {
    const { data, cacheHint } = await getSiteSettingsWithCacheHint();
    if (data.staging) {
      disableCache();
    } else if (cache?.enabled) {
      cache.set(cacheHint);
    }
    return data;
  } catch (error) {
    console.error("[emdash] Failed to load site settings:", error);
    disableCache();
    return {};
  }
}

export function resolveEmDashSiteUrl(
  settings: SafeSiteSettings,
  locals: App.Locals,
  fallbackUrl: URL
): string {
  return normalizeSiteUrl(
    settings.url || locals.emdash?.config?.siteUrl || fallbackUrl.origin
  );
}
