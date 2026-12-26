import { fileURLToPath } from "node:url";
import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import react from "@astrojs/react";
import { d1, r2 } from "@emdash-cms/cloudflare";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";
import emdash from "emdash/astro";

// CJS deps (sanitize-html → postcss, sax) `require()` Node builtins, which
// Rolldown leaves as runtime `require()` calls that throw in Workers.
// Resolve those bare ids to bundled ESM shims instead. `node:`-prefixed
// imports are untouched, and the client bundle has no bare builtin imports.
// Dev is excluded: it runs on real Node, where bare builtin requires work
// natively, and dev's module runner cannot serve these shims to CJS callers.
const builtinShim = (name) =>
  fileURLToPath(new URL(`./src/shims/node-${name}.ts`, import.meta.url));
const builtinShimAliases =
  process.env.NODE_ENV === "development"
    ? []
    : ["fs", "path", "stream", "url"].map((name) => ({
        find: new RegExp(`^${name}$`, "u"),
        replacement: builtinShim(name),
      }));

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
  redirects: {
    "/blog": "/post",
    "/blog/[slug]": "/post/[slug]",
  },
  routeRules: {
    "/": {
      maxAge: 43_200,
      swr: 604_800,
      tags: [
        "posts",
        "pages",
        "projects",
        "engagements",
        "emdash:settings",
        "all",
      ],
    },
    "/post": {
      maxAge: 86_400,
      swr: 604_800,
      tags: ["posts", "emdash:settings", "all"],
    },
    "/post/[slug]": {
      maxAge: 86_400,
      swr: 604_800,
      tags: ["posts", "emdash:settings", "all"],
    },
    "/projects": {
      maxAge: 86_400,
      swr: 604_800,
      tags: ["projects", "emdash:settings", "all"],
    },
    "/projects/[slug]": {
      maxAge: 86_400,
      swr: 604_800,
      tags: ["projects", "emdash:settings", "all"],
    },
    "/engagements": {
      maxAge: 86_400,
      swr: 604_800,
      tags: ["engagements", "emdash:settings", "all"],
    },
    "/engagements/[slug]": {
      maxAge: 86_400,
      swr: 604_800,
      tags: ["engagements", "emdash:settings", "all"],
    },
    "/robots.txt": {
      maxAge: 86_400,
      swr: 604_800,
      tags: ["emdash:settings", "all"],
    },
    "/sitemap.xml": {
      maxAge: 86_400,
      swr: 604_800,
      tags: [
        "posts",
        "pages",
        "projects",
        "engagements",
        "emdash:settings",
        "all",
      ],
    },
    "/sitemap-static.xml": {
      maxAge: 86_400,
      swr: 604_800,
      tags: ["emdash:settings", "all"],
    },
    "/sitemap-[collection].xml": {
      maxAge: 86_400,
      swr: 604_800,
      tags: [
        "posts",
        "pages",
        "projects",
        "engagements",
        "emdash:settings",
        "all",
      ],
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
    resolve: {
      alias: builtinShimAliases,
    },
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
