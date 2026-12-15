export interface CustomSitemapRoute {
  lastmod?: string;
  path: string;
}

export const STATIC_SITEMAP_PATH = "/sitemap-static.xml";

/**
 * Custom (non-CMS) Astro routes included in /sitemap-static.xml.
 * Add new static or custom pages here so they appear alongside EmDash's
 * collection sitemaps in /sitemap.xml.
 */
export const CUSTOM_SITEMAP_ROUTES: readonly CustomSitemapRoute[] = [
  { path: "/" },
];

const TRAILING_SLASH_RE = /\/$/;
const AMP_RE = /&/g;
const LT_RE = /</g;
const GT_RE = />/g;
const QUOT_RE = /"/g;
const APOS_RE = /'/g;
const SITEMAP_BLOCK_RE = /<sitemap\b[^>]*>([\s\S]*?)<\/sitemap>/gi;
const LOC_RE = /<loc>([\s\S]*?)<\/loc>/i;
const LASTMOD_RE = /<lastmod>([\s\S]*?)<\/lastmod>/i;

interface SitemapIndexItem {
  lastmod?: string;
  loc: string;
}

export function escapeXml(value: string): string {
  return value
    .replace(AMP_RE, "&amp;")
    .replace(LT_RE, "&lt;")
    .replace(GT_RE, "&gt;")
    .replace(QUOT_RE, "&quot;")
    .replace(APOS_RE, "&apos;");
}

function unescapeXml(value: string): string {
  return value
    .replaceAll("&apos;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<")
    .replaceAll("&amp;", "&");
}

export function normalizeSiteUrl(siteUrl: string): string {
  return siteUrl.replace(TRAILING_SLASH_RE, "");
}

export function buildUrlsetXml(
  siteUrl: string,
  routes: readonly CustomSitemapRoute[]
): string {
  const base = `${normalizeSiteUrl(siteUrl)}/`;
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const route of routes) {
    const loc = new URL(route.path, base).href;
    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(loc)}</loc>`);
    if (route.lastmod) {
      lines.push(`    <lastmod>${escapeXml(route.lastmod)}</lastmod>`);
    }
    lines.push("  </url>");
  }

  lines.push("</urlset>");
  return lines.join("\n");
}

function extractSitemapIndexItems(xml: string): SitemapIndexItem[] {
  const items: SitemapIndexItem[] = [];
  for (const match of xml.matchAll(SITEMAP_BLOCK_RE)) {
    const block = match[1];
    if (!block) {
      continue;
    }
    const locMatch = LOC_RE.exec(block);
    const rawLoc = locMatch?.[1]?.trim();
    if (!rawLoc) {
      continue;
    }
    const lastmodMatch = LASTMOD_RE.exec(block);
    const rawLastmod = lastmodMatch?.[1]?.trim();
    items.push({
      loc: unescapeXml(rawLoc),
      ...(rawLastmod ? { lastmod: unescapeXml(rawLastmod) } : {}),
    });
  }
  return items;
}

export function mergeSitemapIndexXml(
  emdashXml: string | null,
  extraSitemapUrls: readonly string[]
): string {
  const seen = new Set<string>();
  const entries: SitemapIndexItem[] = [];

  for (const loc of extraSitemapUrls) {
    if (!seen.has(loc)) {
      seen.add(loc);
      entries.push({ loc });
    }
  }

  if (emdashXml) {
    for (const item of extractSitemapIndexItems(emdashXml)) {
      if (!seen.has(item.loc)) {
        seen.add(item.loc);
        entries.push(item);
      }
    }
  }

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const entry of entries) {
    lines.push("  <sitemap>");
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    if (entry.lastmod) {
      lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    }
    lines.push("  </sitemap>");
  }

  lines.push("</sitemapindex>");
  return lines.join("\n");
}
