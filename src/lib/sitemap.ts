export const STATIC_SITEMAP_PATH = "/sitemap-static.xml";

/**
 * Custom (non-CMS) Astro routes included in /sitemap-static.xml.
 * Add new static or custom paths here so they appear alongside EmDash's
 * collection sitemaps in /sitemap.xml.
 */
export const CUSTOM_SITEMAP_ROUTES: readonly string[] = [
  "/",
  "/post",
  "/projects",
  "/engagements",
];

const TRAILING_SLASH_RE = /\/+$/u;
const AMP_RE = /&/gu;
const LT_RE = /</gu;
const GT_RE = />/gu;
const QUOT_RE = /"/gu;
const APOS_RE = /'/gu;
const SITEMAP_BLOCK_RE = /<sitemap\b[^>]*>(?<body>[\s\S]*?)<\/sitemap>/giu;
const LOC_RE = /<loc>(?<loc>[\s\S]*?)<\/loc>/iu;
const LASTMOD_RE = /<lastmod>(?<lastmod>[\s\S]*?)<\/lastmod>/iu;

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
  routes: readonly string[]
): string {
  const base = `${normalizeSiteUrl(siteUrl)}/`;
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const path of routes) {
    const loc = new URL(path, base).href;
    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(loc)}</loc>`);
    lines.push("  </url>");
  }

  lines.push("</urlset>");
  return lines.join("\n");
}

function extractSitemapIndexItems(xml: string): SitemapIndexItem[] {
  const items: SitemapIndexItem[] = [];
  for (const match of xml.matchAll(SITEMAP_BLOCK_RE)) {
    const block = match.groups?.body;
    if (!block) {
      continue;
    }
    const locMatch = LOC_RE.exec(block);
    const rawLoc = locMatch?.groups?.loc?.trim();
    if (!rawLoc) {
      continue;
    }
    const lastmodMatch = LASTMOD_RE.exec(block);
    const rawLastmod = lastmodMatch?.groups?.lastmod?.trim();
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
