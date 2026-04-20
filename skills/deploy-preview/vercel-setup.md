# Vercel preview setup — {{ projectSlug }}

Everything you need to get `{{ projectSlug }}` onto a Vercel preview environment. Follow top to bottom; every step is either a link, a CLI command, or a dashboard action.

## 0. Prerequisites

- A Vercel account and team with permission to create projects.
- Node 22.x and `pnpm` installed locally.
- `vercel` CLI: `pnpm dlx vercel --version` (or install globally: `pnpm add -g vercel`).
- The project sits under your workspace at `{{ site-dir }}`.

## 1. Link the project

Two options. Pick one.

### Option A — CLI

```bash
cd {{ site-dir }}
pnpm dlx vercel link
```

Choose the team, accept "Link to existing project?" if you've created one in the dashboard; otherwise let it create a new one. The CLI writes `.vercel/project.json` (git-ignored).

### Option B — Dashboard

1. https://vercel.com/new → Import the repo.
2. Framework preset: `{{ framework }}` (auto-detected).
3. Root directory: the folder that contains `package.json` (usually the repo root).
4. Connect the repo; deploy won't succeed yet — the env vars come next.

## 2. Confirm framework + build settings

In **Project Settings → General → Build & Development Settings**:

| Field | Value |
| --- | --- |
| Framework preset | `{{ framework }}` |
| Build command | `pnpm build` |
| Output directory | `{{ outputDirectory }}` |
| Install command | `pnpm install` |
| Development command | `pnpm dev` |

If any field is different, override it — the starter's `package.json` scripts are canonical.

## 3. Environment variables

Vercel splits envs into `Production`, `Preview`, and `Development`. For preview:

**Set these in Settings → Environment Variables → Preview:**

| Name | Scope | Source |
| --- | --- | --- |
| `PUBLIC_SITE_URL` | public | Your preview URL (Vercel fills this in automatically via `VERCEL_URL`; if the starter expects the `PUBLIC_SITE_URL` name, set it to `https://$VERCEL_URL`). |
| _(add every required variable from `.env.preview.example` here, one row per variable)_ | | |

**Server-only variables** (mark them as not exposed to the browser — Vercel does this automatically for vars that do not start with `PUBLIC_`):

| Name | Why it's needed |
| --- | --- |
| _(e.g. `SUPABASE_SERVICE_ROLE_KEY`)_ | Server API routes + webhooks. |
| _(e.g. `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`)_ | Payments webhook verification. |
| _(e.g. `SANITY_API_READ_TOKEN`, `SANITY_PREVIEW_SECRET`)_ | CMS reads and preview authentication. |

Rule of thumb: anything that starts with `PUBLIC_` is safe to ship to the browser; everything else is server-only.

## 4. Branching strategy

- **Preview deploys** run on every push to a non-production branch and every pull request.
- **Production** deploys run on the branch you set under **Settings → Git → Production Branch** (usually `main` or `production`). Leave this blank or point it at a branch that won't be used until launch so preview is the only surface until you're ready.
- Optional: create a `preview` long-lived branch and push to it to produce a stable preview URL (Vercel aliases it automatically).

## 5. Security headers

`vercel.json` committed at the project root sets:

- `Content-Security-Policy`
- `Strict-Transport-Security`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `X-Frame-Options: DENY`

Verify after the first deploy:

```bash
curl -I https://<preview-url> | grep -iE 'content-security-policy|strict-transport|x-content-type|x-frame'
```

Every header above should appear.

## 6. First preview deploy

```bash
cd {{ site-dir }}
pnpm build
pnpm dlx vercel --prebuilt
```

The CLI prints the preview URL. Paste it into `notes/deploy-summary.md` under **Preview URL**.

## 7. Sanity checks

- Open the preview URL; home page renders without console errors.
- `curl -I https://<preview-url>` shows every security header from step 5.
- Forms (`/contact` or equivalents) submit to the expected endpoint (check Network tab in DevTools).
- If Sanity is wired (editable_brochure): `/studio` loads and shows the seeded documents.
- If Supabase is wired (app_lite): authenticated pages gate correctly; `pnpm -C {{ site-dir }} preview` locally also works with the same env set in `.env.preview.local`.

## 8. Rollback plan

- Each deploy is immutable; rollback = promote a previous preview. Dashboard → Deployments → `…` → Promote to production.
- The CLI command equivalent: `pnpm dlx vercel rollback`.

## 9. Handoff

Once the preview URL is confirmed, update `notes/deploy-summary.md` and re-run:

```bash
/website-factory:deploy-preview {{ site-dir }}
```

The skill will confirm `workflowStatus.deploy = "preview-ready"` (every required env var bound) and print the next step — either `/website-factory:publish-site {{ site-dir }}` or another QA pass.
