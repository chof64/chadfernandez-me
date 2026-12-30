# AGENTS.md

## Project
Personal website: Astro 7, EmDash CMS (Cloudflare D1 + R2), Tailwind v4, Oxlint + Oxfmt (`oxlint.config.ts`, `oxfmt.config.ts`).

## Critical Rules
1. Use `~/` path alias for all imports (maps to `src/`)
2. Prefer `.astro` components for all public pages; React is installed solely for EmDash's `/_emdash/admin` UI.
3. Keep the existing Tailwind tokens and `globals.css`/`local.css` structure.

## After Making Changes
Run `pnpm check`, `pnpm typecheck`, and `pnpm test` to verify lint, formatting (Oxlint + Oxfmt), types, and the contribution label logic.
Run `pnpm build` when changing build config, dependencies, routes, or assets.

## Commands
| Command | Action |
|---------|--------|
| `pnpm dev` | Dev server (also generates `emdash-env.d.ts`) |
| `pnpm build` | Production build to `.cloudflare/output/` |
| `pnpm preview` | Preview the build locally |
| `pnpm deploy` | Deploy to Cloudflare Workers via `cf` (manual) |
| `pnpm deploy:preview` | Deploy a branch preview via `cf` (manual) |
| `pnpm generate-types` | Regenerate `.cloudflare/types/` worker types |
| `pnpm emdash doctor` | Check EmDash scheduler wiring |
| `pnpm emdash types` | Regenerate `emdash-env.d.ts` from a running EmDash instance |
| `pnpm db:seed` | Apply `.emdash/seed.json` to the local D1 database |
| `pnpm db:seed:export` | Regenerate `.emdash/seed.json` from the local D1 database |
| `pnpm db:push` | Push `.emdash/seed.json` schema to a live instance (additive; needs `--url`) |
| `pnpm check` | Oxlint + Oxfmt check |
| `pnpm check:write` | Fix safe Oxlint issues, format with Oxfmt |
| `pnpm check:unsafe` | Fix all Oxlint issues, format with Oxfmt |
| `pnpm typecheck` | Astro sync and type check |
| `pnpm test` | Node test runner for contribution label logic |

## EmDash Core & Cloudflare Setup
- Live content loader: `src/live.config.ts` (`_emdash` collection via `emdashLoader()`).
- Worker entrypoint: `src/worker.ts` (re-exports `EmDashWorker as default`, `EmDashRoom`, `EmDashRoomSite`, `PluginBridge`).
- Generated collection types: `emdash-env.d.ts` (committed baseline; regenerated on `pnpm dev` or `pnpm emdash types`).
- Committed dev seed: `.emdash/seed.json` (fresh local/preview databases initialize from it automatically; refresh with `pnpm db:seed:export` after schema changes, apply to existing local state with `pnpm db:seed`).
- Worker config (`cloudflare.config.ts`, the only config): D1 (`DB` -> `chadfernandez-me-db`), R2 (`MEDIA` -> `chadfernandez-me-media`), `SESSION` KV for EmDash admin sessions, Cron (`* * * * *`), plus isolated bindings in the `ctx.isPreview` branch (`chadfernandez-me-db-preview`, `chadfernandez-me-media-preview`). `db:seed` reads the D1 `database_id` from it.
- Deployed via Cloudflare Dashboard Git integration (**Workers Builds**): `pnpm build` then `pnpm deploy` (preview branches: `pnpm deploy:preview`).

## Environment & Secrets
- No build-time env vars are required; `astro.config.mjs` sets `site: "https://chadfernandez.me"`.
- Runtime secret `EMDASH_ENCRYPTION_KEY`: generate with `pnpm emdash secrets generate` and configure in Cloudflare Dashboard > Settings > Variables and Secrets (and optionally in gitignored `.dev.vars` from `.dev.vars.example` for local dev).
- Leave `EMDASH_SITE_URL` unset (don't add it to `env` in `cloudflare.config.ts`) so local dev on `http://localhost:4321` is not overridden (on Cloudflare Workers, EmDash auto-detects `https://<hostname>` during setup).

## Metadata
`layout.astro` and `sitemap.xml.ts` use `Astro.site` (from `site` in `astro.config.mjs`, falling back to `Astro.url`) for canonical, Open Graph, Twitter, and sitemap URLs.
