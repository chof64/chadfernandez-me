# chof64/chadfernandez-me

**chadfernandez-me** repository contains the code for my personal website. Built with Astro, EmDash CMS (Cloudflare D1 + R2), and Tailwind CSS. The goal is to build a responsive and simple website + blog to have my own little space in the web where I can share things that are cool and interesting.

## Development

```sh
pnpm install
pnpm dev
```

The EmDash admin UI is available locally at `/_emdash/admin`. No `.env` or `.dev.vars` file is required to run locally; if you need local Worker runtime secrets (such as `EMDASH_ENCRYPTION_KEY` from `pnpm emdash secrets generate`), copy `.dev.vars.example` to `.dev.vars`.

### Seeding local content

Content types and entries live in D1, so a fresh checkout starts with an empty local database. The committed `.emdash/seed.json` keeps every checkout in sync:

- **Fresh checkout:** just run `pnpm dev` — EmDash initializes a new local database from the seed file automatically.
- **Existing checkout:** run `pnpm db:seed` after pulling seed changes. It applies the seed to your local database, skipping entries that already exist.
- **After changing the schema in `/_emdash/admin`:** run `pnpm db:seed:export` to regenerate the seed from your local database, review the diff, and commit it. The export refuses to drop collections that are in the committed seed but missing locally (pass `--force` to override).

Exports are schema-only by default (collections, fields, taxonomies, menus). Extra arguments pass through to EmDash, e.g. `pnpm db:seed:export -- --with-content=all` to include entries. To seed from production instead of a local database, export the D1 dump first as described in [EmDash's schema-evolution guide](https://docs.emdashcms.com/deployment/schema-evolution/).

### Pushing schema to production

Content-model changes ship to live instances with `emdash schema` under the hood — never by hand-writing SQL:

1. Authenticate once with `pnpm emdash login --url https://chadfernandez.me` (device flow), or create an API token in admin **Settings → API Tokens** and export `EMDASH_TOKEN` (CI-friendly).
2. Preview the plan: `pnpm db:push --url https://chadfernandez.me --dry-run`.
3. Apply: `pnpm db:push --url https://chadfernandez.me` (prompts for confirmation; `--yes` skips it, `EMDASH_URL` replaces `--url`).

The push diffs `.emdash/seed.json` against the target and is additive-only: it creates missing collections and adds missing fields, never deletes, renames, or alters anything. It stops on the first error and is safe to re-run. Reference fields are skipped (create relations in admin); type, required, searchable, and supports mismatches are reported rather than fixed. It also warns about collections and fields that exist on the target but not in the seed — delete them on the target, or run `pnpm db:seed:export` to adopt them into the seed. Rehearse risky changes against a branch preview environment first.

CI runs `pnpm db:push --check` against production on every PR and main push, failing when production is behind the seed. Store the API token as the `EMDASH_TOKEN` repository secret (repo **Settings → Secrets and variables → Actions**). This enforces the safe rollout order for additive changes: push the schema first, then merge and deploy the code that reads it. Schema is never applied automatically — a human always runs the push.

Run `pnpm check`, `pnpm typecheck`, and `pnpm test` before committing, and `pnpm build` to verify the production build:

```sh
pnpm build
```

## Deployment (Cloudflare Dashboard)

Deployments run via Cloudflare Workers Builds Git integration:

- **Build command:** `pnpm build`
- **Deploy command:** `pnpm wrangler deploy`
- **Secrets:** Set `EMDASH_ENCRYPTION_KEY` under **Settings > Variables and Secrets** (encrypted secret).

`dist/` contains the Cloudflare Worker and static assets (`pnpm wrangler deploy` also works manually). See [DEPLOY.md](/DEPLOY.md) for variables, secrets, SMTP magic-link setup, and preview configuration.

## License

**chof64/chadfernandez-me** is licensed under the [MIT License](/LICENSE).
