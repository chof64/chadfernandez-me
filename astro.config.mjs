import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import react from "@astrojs/react";
import { d1, r2 } from "@emdash-cms/cloudflare";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";
import emdash from "emdash/astro";

export default defineConfig({
  site: "https://chadfernandez.me",
  output: "server",
  adapter: cloudflare({
    imageService: {
      build: "compile",
      runtime: "passthrough",
    },
  }),
  cache: {
    provider: cacheCloudflare(),
  },
  routeRules: {
    "/": {
      maxAge: 3600,
      swr: 604_800,
      tags: ["posts", "pages", "emdash:settings", "all"],
    },
    "/blog": {
      maxAge: 3600,
      swr: 604_800,
      tags: ["posts", "emdash:settings", "all"],
    },
    "/blog/[slug]": {
      maxAge: 3600,
      swr: 604_800,
      tags: ["posts", "emdash:settings", "all"],
    },
    "/robots.txt": {
      maxAge: 86_400,
      swr: 604_800,
      tags: ["emdash:settings", "all"],
    },
    "/sitemap.xml": {
      maxAge: 86_400,
      swr: 604_800,
      tags: ["posts", "pages", "emdash:settings", "all"],
    },
    "/sitemap-static.xml": {
      maxAge: 86_400,
      swr: 604_800,
      tags: ["emdash:settings", "all"],
    },
    "/sitemap-[collection].xml": {
      maxAge: 86_400,
      swr: 604_800,
      tags: ["posts", "pages", "emdash:settings", "all"],
    },
  },
  integrations: [
    react(),
    emdash({
      database: d1({ binding: "DB", session: "auto", coalesce: true }),
      storage: r2({ binding: "MEDIA" }),
      toolbar: "client",
      admin: {
        siteName: "Chad Fernandez",
        favicon: "/favicon.ico",
        locales: ["en"],
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
  build: {
    inlineStylesheets: "always",
  },
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Inter",
      cssVariable: "--font-inter",
      weights: [400, 500, 600],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["sans-serif"],
    },
  ],
});
