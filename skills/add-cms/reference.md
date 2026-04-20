# add-cms — per-provider runbook and templates

Two providers, three branches. This page collects the per-branch steps the skill executes and the setup-doc templates it writes into the project.

## Decision matrix

| Archetype | Supabase | Sanity | Stripe |
| --- | --- | --- | --- |
| `brochure` | — | — | — |
| `editable_brochure` | — | always | — |
| `app_lite` | always | optional (per plan.cmsMode.provider or brief.cmsPreference) | only if `brief.requiredFeatures` includes `e-commerce`, `donations`, or `ticketing` with a paid path |

Source: [`../cms-decision-rules/SKILL.md`](../cms-decision-rules/SKILL.md).

## Sanity runbook (editable_brochure)

### Starter touchpoints

From `starters/astro-sanity/starter.json#customizationContract`:

- `sanitySchemas` → `sanity/schemas/`
- `sanityStudioConfig` → `sanity/sanity.config.ts`
- `sanityStudioStructure` → `sanity/structure.ts`
- `siteFallback` → `src/content/site.fallback.json` (offline mode)
- Studio base path → `PUBLIC_SANITY_STUDIO_BASE_PATH` (default `/studio`)

### Verify (read-only)

1. `sanity/schemas/` contains: `siteSettings.ts`, `homePage.ts`, `page.ts`, `service.ts`, `post.ts`, `author.ts`, `teamMember.ts`, `testimonial.ts`, `faqItem.ts`, `galleryImage.ts`. If any is missing, stop with `starter-contract-drift` error.
2. `sanity/sanity.config.ts` imports the schema set.
3. `src/lib/sanity.ts` (or the starter's equivalent) picks online/offline based on `PUBLIC_SANITY_PROJECT_ID`.

### Write seed documents

Under `sanity/seed/`:

#### `site-settings.json`

```json
{
  "_id": "siteSettings",
  "_type": "siteSettings",
  "title": "{{ brief.businessName }}",
  "tagline": "{{ derived from brief.websiteGoal }}",
  "description": "{{ brief.businessDescription }}",
  "contact": {
    "email": "{{ brief.contact.email | '' }}",
    "phone": "{{ brief.contact.phone | '' }}",
    "address": "{{ brief.contact.address | '' }}"
  },
  "nav": {
    "primary": [ /* plan.sitemap or brief.pagesRequired */ ],
    "legal": [ /* brief.legalPages */ ]
  },
  "primaryCTA": { /* brief.primaryCTA */ },
  "seo": { "defaults": { /* per content-seo-standards */ } },
  "motionLevel": "{{ brief.animationLevel }}",
  "features": { /* plan.featureFlags or derived from brief.requiredFeatures */ }
}
```

#### `home-page.json`

```json
{
  "_id": "homePage",
  "_type": "homePage",
  "hero": {
    "heading": "{{ content-seed.json home hero headline }}",
    "subheading": "{{ content-seed.json home hero subheading }}"
  },
  "sections": [ /* content-seed.json home sections list */ ]
}
```

Never interpolate a `null` or `undefined` into the JSON; keep empty strings for missing values.

### `cms-sanity-setup.md` template

```md
# Sanity setup — {{ businessName }}

## 1. Create the project

- Option A: CLI. `pnpm dlx sanity@latest init` inside `sanity/`; when prompted, reuse the existing `sanity.config.ts`.
- Option B: Dashboard. Create a project at https://www.sanity.io/manage; capture the **projectId** and the **dataset** names (use `production` for live, `staging` for preview).

## 2. Environment variables

Add to your host platform (Vercel / Netlify / Cloudflare Pages) **and** to a local `.env.local` for development:

| Name | Scope | Value |
| --- | --- | --- |
| `PUBLIC_SANITY_PROJECT_ID` | public | projectId from step 1 |
| `PUBLIC_SANITY_DATASET` | public | `production` |
| `PUBLIC_SANITY_API_VERSION` | public | `2024-06-01` |
| `PUBLIC_SANITY_STUDIO_BASE_PATH` | public | `/studio` |
| `SANITY_API_READ_TOKEN` | server | viewer token from Sanity dashboard |
| `SANITY_PREVIEW_SECRET` | server | random 32+ char string |

Never commit these to git.

## 3. CORS

In the Sanity dashboard → API → CORS origins, add **only**:

- Production domain (e.g. `https://{{ domain }}`)
- Preview / staging subdomain (if any)
- Studio URL (if deployed)

Do **not** add `*`. Do **not** add `http://localhost:*` to a production project — use a separate dataset for local work.

## 4. Studio

- Local: `pnpm studio:dev` (starts at `/studio` on the local dev server).
- Deploy: `pnpm studio:deploy` — Sanity hosts it at `<studio-name>.sanity.studio`.
- Invite editors per person. No shared accounts.

## 5. Seed the dataset

One-time, on an empty dataset:

```bash
pnpm dlx sanity@latest dataset import sanity/seed/site-settings.json production
pnpm dlx sanity@latest dataset import sanity/seed/home-page.json production
```

On a populated dataset, open the studio and create the documents manually instead.

## 6. Flip from offline → online

- Confirm `PUBLIC_SANITY_PROJECT_ID` is set in the host env.
- Redeploy.
- Visit the homepage and verify content now renders from Sanity. The fallback at `src/content/site.fallback.json` remains as a safety net if the API is unreachable.

## Health check

- `curl https://<projectId>.api.sanity.io/v2024-06-01/data/query/production?query=*%5B_type%3D%3D%22siteSettings%22%5D%5B0%5D` returns your seeded document.
- Studio loads at `/studio` with no console errors.
- Logged-out visitors cannot edit.
```

## Supabase runbook (app_lite)

### Starter touchpoints

From `starters/sveltekit-business/starter.json#customizationContract`:

- `dataInterface` → `src/lib/server/adapters/data.ts`
- `supabaseData` → `src/lib/server/data/supabase/repository.ts`
- `memoryData` → `src/lib/server/data/memory/repository.ts`
- `factory` → `src/lib/server/adapters/index.ts`
- `migrations` → `supabase/migrations/`
- Initial migration: `supabase/migrations/0001_initial.sql`
- Tables: events, listings, pages, inquiries

### Verify (read-only first)

1. `supabase/migrations/0001_initial.sql` exists. Read it; confirm every `CREATE TABLE` is followed by `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` and at least one `CREATE POLICY` per operation used.
2. `src/lib/server/adapters/index.ts` exports a factory that returns the Supabase adapter when `PUBLIC_SUPABASE_URL` is set and the Memory adapter otherwise.
3. `src/lib/server/data/supabase/repository.ts` uses the anon client for reads and the service-role client only from server-context code.

### When a new migration is needed

Brief-driven additions (e.g. brief lists `booking` → need a `bookings` table not in the starter schema) go into a new file: `supabase/migrations/0002_<change>.sql`. Rules:

- Filename prefix is one above the highest existing.
- File starts with a `-- purpose: …` comment naming the table and the driving brief field.
- Every new table: `CREATE TABLE` → `ENABLE ROW LEVEL SECURITY` → per-operation `CREATE POLICY`.
- No destructive statements (`DROP TABLE`, `DROP COLUMN`) without a companion comment listing the rollback plan.

### `cms-supabase-setup.md` template

```md
# Supabase setup — {{ businessName }}

## 1. Create the project

- Dashboard: https://supabase.com/dashboard → New project. Region: nearest to audience.
- CLI: `pnpm dlx supabase init` then `pnpm dlx supabase start` for a local stack.

Capture from **Project Settings → API**:

- `PUBLIC_SUPABASE_URL` — the project URL.
- `PUBLIC_SUPABASE_ANON_KEY` — the anon key.
- `SUPABASE_SERVICE_ROLE_KEY` — the service-role key. Server-only; never shipped to the client.

## 2. Apply migrations

```bash
pnpm db:push
```

Or, in the dashboard SQL editor, paste each file in `supabase/migrations/` in order.

Verify every migration succeeded: **Database → Tables** shows the expected schema.

## 3. Verify RLS

Run in the SQL editor:

```sql
select relname, relrowsecurity
from pg_class
where relnamespace = 'public'::regnamespace
  and relkind = 'r';
```

Every row must show `relrowsecurity = true`. If any table is `false`, that is a blocker — the migration that created it is missing `ENABLE ROW LEVEL SECURITY`.

Then audit policies:

```sql
select tablename, policyname, permissive, roles, cmd
from pg_policies
where schemaname = 'public'
order by tablename, cmd;
```

Expect at least one row per (table, cmd) pair that the app uses. See `security-baseline.md` for the default policy set.

## 4. Auth providers

Enable only the providers listed in `brief.integrations[]`:

- Email + password (default, unless the brief explicitly opts out).
- OAuth providers per the brief; everything else stays disabled.

Password policy: min length 12; enable the Supabase strength meter.

## 5. Storage

Create buckets referenced in the adapters (check `src/lib/server/data/supabase/repository.ts` for bucket names). Default policy: authenticated writes only; public reads only when the customization contract marks the bucket as public-read.

## 6. Stripe (only if payments / donations / paid ticketing)

- Get `PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` from the Stripe dashboard (test mode first).
- Point Stripe's webhook at `https://<site>/api/stripe/webhook` (the starter's endpoint).
- Test locally: `stripe listen --forward-to localhost:5173/api/stripe/webhook`.
- Every webhook handler verifies the signature before processing — see `src/routes/api/stripe/webhook/+server.ts`.

## 7. Environment summary

| Name | Scope | Required |
| --- | --- | --- |
| `PUBLIC_SUPABASE_URL` | public | yes |
| `PUBLIC_SUPABASE_ANON_KEY` | public | yes |
| `SUPABASE_SERVICE_ROLE_KEY` | server | yes (webhooks, ingest) |
| `PUBLIC_FEATURE_*` | public | per `src/lib/features.ts` |
| `PUBLIC_STRIPE_PUBLISHABLE_KEY` | public | if payments |
| `STRIPE_SECRET_KEY` | server | if payments |
| `STRIPE_WEBHOOK_SECRET` | server | if payments |
| `RESEND_API_KEY` | server | if email notifications |
| `INQUIRY_NOTIFY_TO` | server | if email notifications |

Add public values to the host platform's public env. Add server-only values to the server env. Never commit any of these.

## 8. Health check

- `pnpm -C <site-dir> dev` — home page loads, renders from Supabase (not the memory adapter).
- RLS denies unauthenticated writes: try to `insert` into a protected table via anon key → expect `new row violates row-level security policy`.
- Stripe webhook (if enabled) returns 200 on a valid signed event and 400 on an unsigned request.
```

## Optional Sanity on app_lite

When `plan.cmsMode.provider = "sanity"` on `app_lite`:

- The sveltekit-business starter does **not** ship Sanity. Adding it is a manual integration task.
- Write `notes/cms-sanity-setup.md` with:
  1. Install: `pnpm add @sanity/client` (the user runs this).
  2. Create `src/lib/server/sanity.ts` with a thin fetcher.
  3. Mount a `/studio` route if the client wants an embedded studio (optional — or host the studio separately at `<studio>.sanity.studio`).
  4. Follow the same CORS / token / env steps from the `editable_brochure` Sanity runbook.
- Add a todo `{ id: "cms-sanity-integration", phase: "cms", category: "integration", summary: "Sanity was requested on app_lite. See notes/cms-sanity-setup.md.", blocking: false }`.
- Do not run `pnpm add` or modify `src/lib/server/adapters/*` from this skill.

## Secret sweep

Always run before marking the phase complete. Grep the project tree (excluding `node_modules/`, `.git/`, and `.env*`) for:

- `pk_live_` / `pk_test_` (Stripe publishable — public, but flag for sanity).
- `sk_live_` / `sk_test_` / `rk_live_` / `rk_test_` (Stripe secret / restricted — **blocker** if committed).
- `eyJ` at the start of a string (JWT — likely Supabase keys).
- `service_role` literal values.
- Full Supabase URL in non-`.env*` files (e.g. `https://<ref>.supabase.co/rest/v1/…`).
- Obvious API keys in `.ts`, `.js`, `.svelte`, `.astro`, `.mdx`, `.json`, `.md`.

Any hit blocks the skill until the user rotates the value and removes it from git history.
