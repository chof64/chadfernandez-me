import { getSiteSettings } from "emdash";
import { normalizeSiteUrl } from "~/lib/sitemap";

export type SafeSiteSettings = Awaited<ReturnType<typeof getSiteSettings>>;

export async function getSafeSiteSettings(
  locals: App.Locals
): Promise<SafeSiteSettings> {
  if (!locals.emdash) {
    return {};
  }

  try {
    return await getSiteSettings();
  } catch (error) {
    console.error("[emdash] Failed to load site settings:", error);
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
