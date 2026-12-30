import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildUrlsetXml,
  mergeSitemapIndexXml,
  normalizeSiteUrl,
} from "./sitemap.ts";

test("normalizes trailing slash from site URL", () => {
  assert.equal(
    normalizeSiteUrl("https://chadfernandez.me/"),
    "https://chadfernandez.me"
  );
  assert.equal(
    normalizeSiteUrl("https://chadfernandez.me//"),
    "https://chadfernandez.me"
  );
  assert.equal(
    normalizeSiteUrl("https://chadfernandez.me"),
    "https://chadfernandez.me"
  );
});

test("builds a urlset XML for custom routes and escapes XML characters", () => {
  const xml = buildUrlsetXml("https://chadfernandez.me", [
    "/",
    "/uses?tab=hardware&view=full",
  ]);

  assert.ok(xml.includes("<loc>https://chadfernandez.me/</loc>"));
  assert.ok(
    xml.includes(
      "<loc>https://chadfernandez.me/uses?tab=hardware&amp;view=full</loc>"
    )
  );
});

test("merges static sitemap with EmDash collection sitemaps", () => {
  const emdashIndex = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>https://chadfernandez.me/sitemap-posts.xml</loc>
    <lastmod>2026-12-15T07:00:00.000Z</lastmod>
  </sitemap>
  <sitemap>
    <loc>https://chadfernandez.me/sitemap-pages.xml</loc>
    <lastmod>2026-12-14T12:00:00.000Z</lastmod>
  </sitemap>
</sitemapindex>`;

  const merged = mergeSitemapIndexXml(emdashIndex, [
    "https://chadfernandez.me/sitemap-static.xml",
  ]);

  assert.ok(
    merged.includes("<loc>https://chadfernandez.me/sitemap-static.xml</loc>")
  );
  assert.ok(
    merged.includes("<loc>https://chadfernandez.me/sitemap-posts.xml</loc>")
  );
  assert.ok(merged.includes("<lastmod>2026-12-15T07:00:00.000Z</lastmod>"));
  assert.ok(
    merged.includes("<loc>https://chadfernandez.me/sitemap-pages.xml</loc>")
  );
});

test("handles an empty EmDash sitemapindex and round-trips escaped XML entities", () => {
  const emptyEmdashIndex = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
</sitemapindex>`;

  assert.equal(
    mergeSitemapIndexXml(emptyEmdashIndex, [
      "https://chadfernandez.me/sitemap-static.xml",
    ]),
    `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>https://chadfernandez.me/sitemap-static.xml</loc>
  </sitemap>
</sitemapindex>`
  );

  const escapedIndex = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>https://chadfernandez.me/sitemap-posts.xml?a=1&amp;b=2</loc>
  </sitemap>
</sitemapindex>`;

  const merged = mergeSitemapIndexXml(escapedIndex, [
    "https://chadfernandez.me/sitemap-static.xml",
  ]);
  assert.ok(
    merged.includes(
      "<loc>https://chadfernandez.me/sitemap-posts.xml?a=1&amp;b=2</loc>"
    )
  );
});

test("falls back cleanly when EmDash sitemap index is unavailable", () => {
  const merged = mergeSitemapIndexXml(null, [
    "https://chadfernandez.me/sitemap-static.xml",
  ]);

  assert.equal(
    merged,
    `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>https://chadfernandez.me/sitemap-static.xml</loc>
  </sitemap>
</sitemapindex>`
  );
});

test("deduplicates sitemap index entries by loc", () => {
  const emdashIndex = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>https://chadfernandez.me/sitemap-static.xml</loc>
  </sitemap>
</sitemapindex>`;

  const merged = mergeSitemapIndexXml(emdashIndex, [
    "https://chadfernandez.me/sitemap-static.xml",
  ]);

  assert.equal(merged.split("sitemap-static.xml").length - 1, 1);
});
