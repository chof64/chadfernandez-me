# Deployment Guide (Cloudflare Dashboard)

This project deploys to Cloudflare Workers via **Workers Builds** Git integration using `wrangler.toml`.

## 1. Build Configuration (`Settings > Build`)

Configure your Worker in **Cloudflare Dashboard > Workers & Pages > `chadfernandez-me` > Settings > Build**:

- **Build command:** `pnpm build`
- **Deploy command:** `pnpm wrangler deploy`
- **Preview command (non-production branches):** `pnpm wrangler preview`
- **Build variables:** None required (`site: "https://chadfernandez.me"` is configured in `astro.config.mjs`).

## 2. Cloudflare Resources & Bindings (`wrangler.toml`)

### Production
`wrangler.toml` declares:
- **D1 (`DB`):** `chadfernandez-me-db`
- **R2 (`MEDIA`):** `chadfernandez-me-media`
- **Cron Trigger:** `* * * * *` (EmDash scheduled publishing and maintenance)
- **`SESSION` KV namespace:** Added automatically by `@astrojs/cloudflare` for EmDash admin sessions

Production D1, R2, and `SESSION` KV resources auto-provision on the first `pnpm wrangler deploy`.

### Branch Previews
`wrangler preview` does **not** auto-create missing D1 or KV IDs. Before enabling branch previews:

1. Create isolated preview resources:
   ```sh
   pnpm wrangler d1 create chadfernandez-me-db-preview
   pnpm wrangler r2 bucket create chadfernandez-me-media-preview
   pnpm wrangler kv namespace create chadfernandez-me-preview-session
   ```
2. Add the returned `database_id` under `[[previews.d1_databases]]` and add `[[previews.kv_namespaces]]` (`binding = "SESSION"`, `id = "..."`) in `wrangler.toml`.

## 3. Runtime Variables & Secrets (`Settings > Variables and Secrets`)

Add runtime values in **Settings > Variables and Secrets** (under **Production**, and under **Previews Base** if needed for branch previews):

### Core Secrets & Origin

| Name | Type | Required | Notes |
| --- | --- | --- | --- |
| `EMDASH_ENCRYPTION_KEY` | **Secret** | Yes (for encrypted settings/plugins) | Generate with `pnpm emdash secrets generate`. Keep a recovery backup outside D1. |
| `EMDASH_SITE_URL` | Variable | No | Leave unset in production so EmDash auto-detects `https://chadfernandez.me` during setup. Only pass `--var EMDASH_SITE_URL:https://<preview-url>` (or set per preview) when testing passkeys/setup on a `workers.dev` preview URL. |

### SMTP Email (`EMAIL_SMTP_*`)

EmDash's built-in SMTP transport uses `nodejs_compat` (enabled in `wrangler.toml`) and activates automatically when `EMAIL_SMTP_HOST`, `EMAIL_SMTP_USER`, and `EMAIL_SMTP_PASS` are present:

| Name | Type | Required | Notes |
| --- | --- | --- | --- |
| `EMAIL_SMTP_HOST` | Variable | Yes | SMTP server hostname (e.g., `smtp.example.com`) |
| `EMAIL_SMTP_USER` | Variable | Yes | SMTP login username |
| `EMAIL_SMTP_PASS` | **Secret** | Yes | SMTP password or provider API key |
| `EMAIL_SMTP_FROM` | Variable | If `EMAIL_SMTP_USER` is not an email | Default sender (e.g., `Chad Fernandez <noreply@chadfernandez.me>`), or use `EMAIL_SMTP_FROM_EMAIL` + `EMAIL_SMTP_FROM_NAME` |
| `EMAIL_SMTP_FROM_EMAIL` | Variable | No | Sender email address; takes precedence over `EMAIL_SMTP_FROM` |
| `EMAIL_SMTP_FROM_NAME` | Variable | No | Display name paired with `EMAIL_SMTP_FROM_EMAIL` |
| `EMAIL_SMTP_PORT` | Variable | No | Defaults to `587` (`starttls`). Use `465` for implicit `tls`. Port `25` is blocked by Cloudflare Workers. |
| `EMAIL_SMTP_SECURE` | Variable | No | `"starttls"` or `"tls"` (auto-selected from `EMAIL_SMTP_PORT` when omitted) |
| `EMAIL_SMTP_REPLY_TO` | Variable | No | Optional `Reply-To` address |

Alternatively, you can configure SMTP in **Settings → Email** inside `/_emdash/admin` (requires `EMDASH_ENCRYPTION_KEY`). Values saved in the admin UI take precedence over `EMAIL_SMTP_*` environment variables.

## 4. Enabling Email Magic Links (Dev vs Production)

No feature flag or Astro config toggle is required. EmDash registers `/_emdash/api/auth/magic-link/*` automatically and enables magic-link login whenever an email transport is active:

- **Development (`pnpm dev`):** Active out of the box via EmDash's built-in console provider (`emdash-console-email`). Leave `EMAIL_SMTP_*` commented out in `.dev.vars` (or omit `.dev.vars`), create a local user via `/_emdash/admin/setup` (or `/_emdash/api/setup/dev-bypass?redirect=/_emdash/admin`), then click **Sign in with email** on `/_emdash/admin/login` and copy the magic link from your terminal output or `GET http://localhost:4321/_emdash/api/dev/emails`.
- **Production:** Automatically activates once `EMAIL_SMTP_HOST`, `EMAIL_SMTP_USER`, and `EMAIL_SMTP_PASS` are configured in Cloudflare Dashboard (or saved under **Settings → Email → SMTP**). First-user creation still runs through `/_emdash/admin/setup` (passkey), and magic links sign in existing users afterward.

## 5. First-Deploy Verification

1. Immediately visit `https://chadfernandez.me/_emdash/admin/setup` after the first deploy to claim the admin account and register your passkey (do not leave setup uncompleted on a public URL).
2. Open **Settings → Email** in `/_emdash/admin` and click **Send test email** to verify SMTP delivery (and ensure SPF/DKIM/DMARC records are set for your sending domain).
3. Verify `https://chadfernandez.me/robots.txt` returns EmDash's `Disallow: /_emdash/` rules.
