# Cloudflare Pages preview setup — {{ projectSlug }}

Step-by-step for a Cloudflare Pages preview environment. Works for all three starters; sveltekit-business additionally requires `wrangler.toml` because it ships server routes (Pages Functions).

## 0. Prerequisites

- Cloudflare account with a team that can create Pages projects.
- Node 22.x and `pnpm` installed locally.
- `wrangler` CLI: `pnpm dlx wrangler --version` (or install globally: `pnpm add -g wrangler`).
- Project at `{{ site-dir }}`.

## 1. Link the project

### Option A — CLI

```bash
cd {{ site-dir }}
pnpm dlx wrangler login
pnpm dlx wrangler pages project create {{ projectSlug }} --production-branch=production
```

Use `production` as the production branch so `main` or working branches only produce preview deploys.

### Option B — Dashboard

1. https://dash.cloudflare.com → Workers & Pages → Create → Connect to Git.
2. Pick the repo. Framework preset: `{{ framework }}`.
3. Build command: `pnpm build`.
4. Build output directory: `{{ outputDirectory }}`.
5. Production branch: `production` (or a branch you won't push to until launch).

## 2. Confirm build settings

Cloudflare Pages reads from the dashboard + `wrangler.toml` (when present). Target values:

| Setting | Value |
| --- | --- |
| Build command | `pnpm build` |
| Build output directory | `{{ outputDirectory }}` |
| Root directory (advanced) | `/` (repo root) |
| Environment variables | set per §3 |

For sveltekit-business, also commit `wrangler.toml`:

```toml
name = "{{ projectSlug }}"
compatibility_date = "2024-09-23"
pages_build_output_dir = ".svelte-kit/cloudflare"
```

`wrangler.toml` binds resource names only. Secret values live in the Cloudflare dashboard.

## 3. Environment variables and secrets

**Dashboard → Pages → your project → Settings → Environment variables.**

Split by deploy context: **Preview** vs **Production**. For preview:

| Name | Scope | Source |
| --- | --- | --- |
| `PUBLIC_SITE_URL` | Preview | Use the preview URL Cloudflare assigns (`*.pages.dev`) or your custom preview alias. |
| _(every `PUBLIC_*` from `.env.preview.example`)_ | Preview | — |

Secrets (server-only, marked as "Encrypted"):

| Name | Why |
| --- | --- |
| _(e.g. `SUPABASE_SERVICE_ROLE_KEY`)_ | Server handlers + ingest. |
| _(e.g. `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`)_ | Payments webhook verification. |
| _(e.g. `SANITY_API_READ_TOKEN`)_ | CMS reads (if Sanity is wired). |

Rule: `PUBLIC_*` in the plain env tab; everything else marked as Encrypted.

For the CLI path, `wrangler pages secret put <NAME> --project-name={{ projectSlug }} --env=preview`.

## 4. Branching

- Pushes to the production branch (`production`) deploy to production. Keep the branch empty until launch.
- Every other branch push produces a **Preview** deploy at `https://<hash>.{{ projectSlug }}.pages.dev`.
- Pull requests inherit the preview context automatically.

## 5. Security headers

Cloudflare Pages applies headers via `public/_headers`. The committed file sets:

```
/*
  Content-Security-Policy: <value>
  Strict-Transport-Security: max-age=63072000; includeSubDomains
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  X-Frame-Options: DENY
```

Verify:

```bash
curl -I https://<preview-url> | grep -iE 'content-security-policy|strict-transport|x-content-type|x-frame'
```

Cloudflare also supports additional rules in `Rules → Transform Rules → Modify Response Header` — generally unnecessary if `_headers` is present.

## 6. Redirects

`public/_redirects` controls server-side redirects at the edge. For static starters, usually empty or just a trailing-slash rule. For sveltekit-business, the adapter handles routing and `_redirects` stays empty.

## 7. First preview deploy

### Via Git

Push a commit to any non-production branch. Watch the **Pages** dashboard for the build; the preview URL appears once the build succeeds.

### Via CLI

```bash
cd {{ site-dir }}
pnpm build
pnpm dlx wrangler pages deploy {{ outputDirectory }} --project-name={{ projectSlug }} --branch=preview
```

Paste the preview URL into `notes/deploy-summary.md`.

## 8. Sanity checks

- Home page renders without console errors.
- `curl -I https://<preview-url>` shows every security header from step 5.
- Forms submit to the expected endpoint.
- If Sanity is wired: `/studio` loads.
- If Supabase is wired (app_lite): auth-gated pages gate correctly; RLS denies unauthenticated writes.
- For sveltekit-business: Pages Functions (routes under `/api/*`) respond — verify with `curl https://<preview-url>/api/<route>` and expect the adapter's 200/401/404 as appropriate.

## 9. Rollback

Pages keeps every deploy. **Dashboard → Pages → project → Deployments → older deploy → Rollback**. Preview URLs remain stable.

## 10. Handoff

Once the preview is stable, update `notes/deploy-summary.md` and re-run `/website-factory:deploy-preview {{ site-dir }}` to flip `workflowStatus.deploy = "preview-ready"`.
