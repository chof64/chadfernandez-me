# AGENTS.md

## Project
Personal website: Astro 7, EmDash CMS (Cloudflare D1 + R2), Tailwind v4, Biome linting.

## Critical Rules
1. Use `~/` path alias for all imports (maps to `src/`)
2. Prefer `.astro` components for all public pages; React is installed solely for EmDash's `/_emdash/admin` UI.
3. Keep the existing Tailwind tokens and `globals.css`/`local.css` structure.

## After Making Changes
Run `pnpm check`, `pnpm typecheck`, and `pnpm test` to verify lint, formatting (Biome), types, and the contribution label logic.
Run `pnpm build` when changing build config, dependencies, routes, or assets.

## Commands
| Command | Action |
|---------|--------|
| `pnpm dev` | Dev server (also generates `emdash-env.d.ts`) |
| `pnpm build` | Production build to `dist/` |
| `pnpm preview` | Preview the build locally |
| `pnpm wrangler deploy` | Deploy `dist/` to Cloudflare Workers (manual) |
| `pnpm emdash doctor` | Check EmDash Wrangler/scheduler wiring |
| `pnpm emdash types` | Regenerate `emdash-env.d.ts` from a running EmDash instance |
| `pnpm check` | Biome lint |
| `pnpm check:write` | Fix safe Biome issues |
| `pnpm check:unsafe` | Fix all Biome issues |
| `pnpm typecheck` | Astro sync and type check |
| `pnpm test` | Node test runner for contribution label logic |

## EmDash Core & Cloudflare Setup
- Live content loader: `src/live.config.ts` (`_emdash` collection via `emdashLoader()`).
- Worker entrypoint: `src/worker.ts` (re-exports `EmDashWorker as default`, `EmDashRoom`, `EmDashRoomSite`, `PluginBridge`).
- Generated collection types: `emdash-env.d.ts` (committed baseline; regenerated on `pnpm dev` or `pnpm emdash types`).
- Wrangler bindings (`wrangler.toml`): D1 (`DB` -> `chadfernandez-me-db`), R2 (`MEDIA` -> `chadfernandez-me-media`), Cron (`* * * * *`), plus isolated `[previews]` bindings (`chadfernandez-me-db-preview`, `chadfernandez-me-media-preview`).
- `@astrojs/cloudflare` binds a `SESSION` KV namespace for EmDash admin sessions (auto-provisioned on `wrangler deploy`; requires a preview `SESSION` KV namespace ID in `[previews]` for `wrangler preview`).
- Local secrets live in `.dev.vars` (gitignored); production encryption key is set with `pnpm wrangler secret put EMDASH_ENCRYPTION_KEY`.

## Environment
- Required in production: `BASE_URL`
- Local dev default: `http://localhost:4321`
- `pnpm build` requires a production `BASE_URL`; the localhost value is for dev only.
- Schema: `astro.config.mjs`
- URL validation: `src/lib/site.ts`
- Build-time only (`access: "public"` in `astro.config.mjs`): set `BASE_URL=https://chadfernandez.me` in Workers Builds > Settings > Build (not in `wrangler.toml` `[vars]`).
- Leave `EMDASH_SITE_URL` unset in `wrangler.toml` `[vars]` so local dev on `http://localhost:4321` is not overridden.

## Metadata
`layout.astro` uses `siteUrl` from `src/lib/site.ts` for canonical, Open Graph, and Twitter URLs.
