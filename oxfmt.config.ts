import { defineConfig } from "oxfmt";

export default defineConfig({
  arrowParens: "always",
  // Format .astro files via prettier-plugin-astro (needs @astrojs/compiler-rs).
  astro: true,
  bracketSameLine: false,
  bracketSpacing: true,
  endOfLine: "lf",
  ignorePatterns: [
    "**/node_modules",
    "**/.astro",
    "**/.cloudflare",
    "**/dist",
    "**/build",
    "**/coverage",
    "emdash-env.d.ts",
    ".emdash/seed.json",
    "**/*.md",
  ],
  jsxSingleQuote: false,
  printWidth: 80,
  proseWrap: "never",
  quoteProps: "as-needed",
  semi: true,
  singleQuote: false,
  sortImports: {
    ignoreCase: true,
    newlinesBetween: true,
    order: "asc",
  },
  sortPackageJson: true,
  sortTailwindcss: {
    functions: ["clsx", "cva", "tw", "twMerge", "cn", "twJoin", "tv"],
    // Tailwind v4 theme lives in CSS; the sorter needs it to order
    // custom utilities like text-foreground correctly.
    stylesheet: "./src/styles/globals.css",
  },
  tabWidth: 2,
  trailingComma: "es5",
  useTabs: false,
});
