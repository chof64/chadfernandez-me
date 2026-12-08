# chof64/chadfernandez-me

**chadfernandez-me** repository contains the code for my personal website. Built with Astro, EmDash CMS (Cloudflare D1 + R2), and Tailwind CSS. The goal is to build a responsive and simple website + blog to have my own little space in the web where I can share things that are cool and interesting.

## Development

```sh
pnpm install
cp .env.example .env
pnpm dev
```

The EmDash admin UI is available locally at `/_emdash/admin`. Put local Wrangler runtime secrets (such as `EMDASH_ENCRYPTION_KEY`, generated with `pnpm emdash secrets generate`) in `.dev.vars`.

Run `pnpm check`, `pnpm typecheck`, and `pnpm test` before committing. For a production build, set `BASE_URL` to the deployed origin:

```sh
BASE_URL=https://chadfernandez.me pnpm build
```

The Cloudflare Worker and static assets output to `dist/` and deploy to Cloudflare Workers with `pnpm wrangler deploy`.

## License

**chof64/chadfernandez-me** is licensed under the [MIT License](/LICENSE).
