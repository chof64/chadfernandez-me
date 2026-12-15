import type { APIContext } from "astro";
import { getSiteSettingsWithCacheHint } from "emdash";
import { normalizeSiteUrl } from "~/lib/sitemap";

export type SafeSiteSettings = Awaited<
  ReturnType<typeof getSiteSettingsWithCacheHint>
>["data"];

export async function getSafeSiteSettings(
  locals: App.Locals,
  cache?: APIContext["cache"]
): Promise<SafeSiteSettings> {
  if (!locals.emdash) {
    if (cache?.enabled) {
      cache.set(false);
    }
    return {};
  }

  try {
    const { data, cacheHint } = await getSiteSettingsWithCacheHint();
    if (cache?.enabled) {
      if (data.staging) {
        cache.set(false);
      } else {
        cache.set(cacheHint);
      }
    }
    return data;
  } catch (error) {
    console.error("[emdash] Failed to load site settings:", error);
    if (cache?.enabled) {
      cache.set(false);
    }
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
