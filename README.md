# chof64/chadfernandez-me

**chadfernandez-me** repository contains the code for my personal website. Built with Astro, EmDash CMS (Cloudflare D1 + R2), and Tailwind CSS. The goal is to build a responsive and simple website + blog to have my own little space in the web where I can share things that are cool and interesting.

## Development

```sh
pnpm install
pnpm dev
```

The EmDash admin UI is available locally at `/_emdash/admin`. No `.env` or `.dev.vars` file is required to run locally; if you need local Worker runtime secrets (such as `EMDASH_ENCRYPTION_KEY` from `pnpm emdash secrets generate`), copy `.dev.vars.example` to `.dev.vars`.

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
