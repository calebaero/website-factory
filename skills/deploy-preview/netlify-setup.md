# Netlify preview setup — {{ projectSlug }}

Step-by-step to stand up a Netlify preview environment for `{{ projectSlug }}`.

## 0. Prerequisites

- A Netlify account / team with permission to create sites.
- Node 22.x and `pnpm` installed locally.
- `netlify` CLI: `pnpm dlx netlify --version` (or install globally: `pnpm add -g netlify-cli`).
- Project at `{{ site-dir }}`.

## 1. Link the project

### Option A — CLI

```bash
cd {{ site-dir }}
pnpm dlx netlify login
pnpm dlx netlify init
```

`netlify init` asks whether to link an existing site or create a new one. Pick the team, name the site (usually `{{ projectSlug }}-preview`), and let the CLI write `.netlify/state.json` (git-ignored).

### Option B — Dashboard

1. https://app.netlify.com/start → "Import from Git".
2. Connect the repo. Branch to deploy: `main` (or your working branch).
3. Build settings: the committed `netlify.toml` provides defaults; review them in the UI.

## 2. Confirm build settings

From `netlify.toml` (committed):

```toml
[build]
  command = "pnpm build"
  publish = "{{ publishDir }}"

[functions]
  directory = "netlify/functions"  # only for sveltekit-business
```

If Netlify's UI shows different values, they win at deploy time — fix the site-level overrides in **Site settings → Build & deploy → Continuous deployment → Build settings**.

## 3. Environment variables

**Site settings → Environment variables** — choose the "All deploy contexts" scope unless a variable truly differs between preview and production. For now, use the `Deploy Previews` scope explicitly to keep preview credentials isolated.

Required public variables (exposed to the browser):

| Name | Value |
| --- | --- |
| `PUBLIC_SITE_URL` | Netlify fills `URL` automatically; set `PUBLIC_SITE_URL` to `$URL` or the alias you're targeting. |
| _(add each `PUBLIC_*` from `.env.preview.example`)_ | |

Server-only (never shipped to the browser):

| Name | Why |
| --- | --- |
| _(e.g. `SUPABASE_SERVICE_ROLE_KEY`)_ | Server handlers. |
| _(e.g. `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`)_ | Payments webhooks. |
| _(e.g. `SANITY_API_READ_TOKEN`)_ | CMS reads. |

Rule: `PUBLIC_*` → safe for the browser. Anything else stays server-only.

## 4. Branching and deploy contexts

Netlify deploy contexts:

- **Production** — the branch named in **Site settings → Build & deploy → Production branch**. Leave this on a branch you won't push to until launch (e.g. `production`), so `main` / working branches only trigger previews.
- **Deploy Previews** — every pull request gets its own URL (`deploy-preview-<number>--<site>.netlify.app`).
- **Branch deploys** — push to any tracked branch to trigger a named deploy. Useful for a long-lived `preview` branch.

Enable "Deploy Previews" under **Site settings → Build & deploy → Deploy contexts**.

## 5. Security headers

`netlify.toml` includes a single `[[headers]]` block for `for = "/*"` that applies:

- `Content-Security-Policy`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `X-Frame-Options: DENY`

Verify after first deploy:

```bash
curl -I https://<preview-url> | grep -iE 'content-security-policy|strict-transport|x-content-type|x-frame'
```

## 6. First preview deploy

```bash
cd {{ site-dir }}
pnpm dlx netlify deploy --build --alias preview
```

Netlify prints a one-off preview URL plus an alias `https://preview--<site-name>.netlify.app` that you can reuse.

Paste the URL into `notes/deploy-summary.md` under **Preview URL**.

## 7. Sanity checks

- Home page loads without console errors.
- `curl -I https://<preview-url>` shows every security header from step 5.
- Forms submit to the expected endpoint.
- If Sanity is wired (editable_brochure): `/studio` loads and shows seeded documents.
- If Supabase is wired (app_lite): auth-gated pages work; unauthenticated writes are denied by RLS (tested once via curl).

## 8. Rollback

- **Deploys** tab → pick a previous deploy → "Publish deploy". The preview alias reverts.
- No destructive action is taken; deploys stay available.

## 9. Handoff

Once the preview is stable, update `notes/deploy-summary.md` and re-run `/website-factory:deploy-preview {{ site-dir }}` — the skill confirms `workflowStatus.deploy = "preview-ready"` once every env var has a source.
