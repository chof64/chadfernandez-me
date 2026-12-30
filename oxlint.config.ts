import { defineConfig } from "oxlint";

export default defineConfig({
  // Astro frontmatter, browser client scripts, and Node scripts/worker.
  env: {
    astro: true,
    browser: true,
    node: true,
  },
  categories: {
    // Outright wrong or useless code: fail the check.
    correctness: "error",
    // Most likely wrong or useless code: fail the check.
    suspicious: "error",
    // Possible performance wins: surface, but don't fail.
    perf: "warn",
    // Strict or opinionated rules: off by default.
    pedantic: "off",
    // Style is the formatter's job: off.
    style: "off",
    restriction: "off",
    nursery: "off",
  },
  ignorePatterns: [
    "**/node_modules",
    "**/.astro",
    "**/.cloudflare",
    "**/dist",
    "**/build",
    "**/coverage",
    "emdash-env.d.ts",
    ".emdash/seed.json",
  ],
});
