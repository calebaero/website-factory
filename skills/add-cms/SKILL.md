---
name: add-cms
description: Conditionally wire the CMS / data layer for a scaffolded and built site. No-op for brochure; for editable_brochure it prepares Sanity (studio schemas, seed documents, CORS + env scaffolding, token scopes); for app_lite it prepares Supabase (migrations check, RLS verification, env scaffolding, seed helpers) and optionally Sanity when the plan requests it. Never commits secrets; writes a host-specific setup document when credentials are missing and leaves the site in its working offline mode.
argument-hint: [site-dir]
disable-model-invocation: true
allowed-tools: Read, Write, Edit, Glob, Grep, Bash(mkdir:*), Bash(ls:*), Bash(cat:*), Bash(pnpm -C:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/render-manifest.mjs:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/smoke-check.mjs:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check:*)
---

# add-cms

User-invocable: `/website-factory:add-cms [site-dir]`.

Stands up the CMS / data layer for a site that has already been scaffolded and built. The skill is **archetype-aware**:

- **`brochure`** — refuses cleanly. No CMS is ever added. Marks `workflowStatus.cms = "skipped"` and tells the user why.
- **`editable_brochure`** (astro-sanity) — prepares the embedded Sanity studio: seeds `siteSettings` and `homePage` content, verifies schema files, writes CORS and token-scope requirements, generates `.env.example` entries, and documents studio deploy steps. Never deploys the studio or creates a Sanity project on the user's behalf.
- **`app_lite`** (sveltekit-business) — prepares Supabase: confirms the initial migration is present, records the table contract in `notes/cms-supabase-setup.md`, verifies RLS is declared on every table, writes env scaffolding, and (when Stripe is in scope) records webhook + secret requirements. When the plan also specifies `cmsMode.provider = "sanity"`, writes a companion `notes/cms-sanity-setup.md` explaining that Sanity must be added as a separate integration (the sveltekit-business starter does not ship Sanity).

**Do not commit secrets.** Every sensitive value stays in a `.env.local` the user maintains outside the repo, or is written to the host platform's environment UI. The skill writes `.env.example` / `.env.schema` and setup docs; nothing else.

**Do not deploy anything.** No `supabase db push`, no `sanity deploy`, no `sanity dataset import`. Those are the user's commands; this skill only prepares the preconditions.

## Inputs

| Source | What |
| --- | --- |
| Argument | `[site-dir]` — path to a scaffolded + built project. Optional; defaults to the most recently-updated project under the workspace root. |
| Marker | `<site-dir>/.website-factory-project.json` — starter, archetype, workflow status. |
| Plan | `sites/<marker.projectSlug>/site-plan.json` if present. Authoritative for `cmsMode.provider`, `contentModel[]`, `security.*`. |
| Brief | `marker.briefPath` — `cmsPreference`, `contentSource`, `dataComplexity`, `integrations[]`, `requiredFeatures[]`, `ticketingNeeds`, `listingNeeds`. |
| Starter contract | [`../../starters/<id>/starter.json`](../../starters/) — CMS touchpoints (`sanitySchemas`, `sanityStudioConfig`, `supabaseData`, migrations path), envVars section. |
| Reference skills | [`cms-decision-rules`](../cms-decision-rules/SKILL.md) — provider rules per archetype. [`security-baseline`](../security-baseline/SKILL.md) — RLS, CORS, webhook signing, cookie, secret requirements. |

## Outputs

Written into `<site-dir>`:

| File | Archetype | Purpose |
| --- | --- | --- |
| `notes/cms-setup.md` | all non-brochure | One-page how-to the agency / client follows: provision the service, get credentials, drop them into the host environment. Has a per-step checklist. |
| `notes/cms-sanity-setup.md` | editable_brochure; optionally app_lite | Sanity-specific: project id + dataset, CORS allowlist, studio deploy, dataset seeding, token creation. |
| `notes/cms-supabase-setup.md` | app_lite | Supabase-specific: migration apply, RLS verification checklist, storage bucket policies, auth provider settings, (if payments) Stripe webhook secret flow. |
| `.env.example` | editable_brochure, app_lite | Appended / updated with exact variable names from the starter's `envVars`. No values. Comments explain public vs. server-only. |
| `sanity/seed/site-settings.json` | editable_brochure | Seed JSON for the Sanity `siteSettings` singleton; the user feeds it to `sanity dataset import`. Contains brief-derived values; no secrets. |
| `sanity/seed/home-page.json` | editable_brochure | Seed JSON for the `homePage` singleton; same. |
| `sanity/seed/README.md` | editable_brochure | Import instructions + safety notes (production vs. staging dataset). |
| `supabase/migrations/…` | app_lite | **Read-only** unless the brief demands a new table — in which case the skill writes a new timestamp-prefixed migration file and records it in the setup doc. Never mutates the starter's `0001_initial.sql`. |
| Marker | all | `workflowStatus.cms` updated (`complete` / `skipped` / `needs-credentials`). `todo[]` appended with any open items. `history[]` appended. |

The skill never writes outside `<site-dir>`. The brief and plan in `sites/<slug>/` are read-only inputs.

## Steps

### 1 — Load state and decide

1. Resolve the site-dir. Stop if missing or not a valid project (marker missing or `markerVersion !== "1.0.0"`).
2. Require `workflowStatus.build = "complete"`. If it is anything else, stop and point at `/website-factory:build-site`.
3. Read the archetype from `marker.productionArchetype`.
4. Read the plan's `cmsMode.provider` if a plan exists; otherwise infer from `brief.cmsPreference`:
   - `brochure` → `none`.
   - `editable_brochure` → `sanity` (always, per [`cms-decision-rules`](../cms-decision-rules/SKILL.md)).
   - `app_lite` → `supabase` is always required; Sanity only if `brief.cmsPreference = "sanity"` (or the plan explicitly sets `cmsMode.provider = "sanity"`).

Record the decision matrix up front. Do not let later steps re-decide.

### 2 — Branch by archetype

#### 2a — `brochure`

1. Write a one-line explanation to the console: "Archetype `brochure` has no CMS. Content is authored in MDX / JSON inside the project. Skipping CMS wiring."
2. Update the marker: `workflowStatus.cms = "skipped"`; append history `{ event: "add-cms:skipped", notes: "archetype=brochure" }`.
3. Point at `/website-factory:qa-site <site-dir>` as the next step.
4. Exit. No files written.

#### 2b — `editable_brochure` (Sanity)

Follow the editable_brochure steps in [`reference.md`](reference.md). Summary:

1. **Verify starter contract.** Confirm `sanity/` directory + schemas under `sanity/schemas/` exist. Confirm `sanity.config.ts` and `structure.ts` exist. If any is missing, stop with a clear error pointing at the starter manifest.
2. **Write the seed documents.** Generate two JSON files under `sanity/seed/` (create dir if needed):
   - `site-settings.json` — one `siteSettings` singleton document. Fields: `title` (businessName), `tagline`, `description`, `contact`, `hours` (if brief supplied), `nav`, `primaryCTA`, `seo.defaults`, `motionLevel`, `features` (the plan's feature flags).
   - `home-page.json` — one `homePage` singleton. Fields: `hero.heading`, `hero.subheading`, `sections[]` built from `content-seed.json.home.sections`.
   Both documents include a `_id` like `siteSettings` / `homePage` (matching the schema's singleton id convention) and `_type` matching the schema name.
3. **Write `sanity/seed/README.md`** — one page covering: what the seed files are, how to apply them (`sanity dataset import sanity/seed/<file>.json <dataset>`), when to apply them (first run on an empty dataset, not a populated one), and how to roll back (`sanity documents delete <id>`).
4. **Update `.env.example`.** Ensure it lists: `PUBLIC_SANITY_PROJECT_ID`, `PUBLIC_SANITY_DATASET`, `PUBLIC_SANITY_API_VERSION`, `PUBLIC_SANITY_STUDIO_BASE_PATH`, `SANITY_API_READ_TOKEN` (server-only), `SANITY_PREVIEW_SECRET` (server-only). Mark server-only vars with a comment. Do not put any values.
5. **Write `notes/cms-sanity-setup.md`** — the step-by-step the user / agency follows. See [`reference.md`](reference.md#cms-sanity-setup-template) for the outline. At minimum:
   - How to create a project at sanity.io (via CLI or dashboard) and get the projectId / dataset names.
   - How to set CORS: add the production origin(s) + studio origin. **No `*`** (per [`security-baseline#sanity`](../security-baseline/SKILL.md)).
   - Token scopes: viewer token for build-time reads; editor token only if the user runs local seed imports.
   - How to run the studio locally (`pnpm studio:dev`) and deploy it (`pnpm studio:deploy`).
   - How to apply the seed (one-line commands).
   - How to confirm the site flips from offline → online (unset `site.fallback.json` is OK; setting `PUBLIC_SANITY_PROJECT_ID` is what activates the live path).
6. **Update marker.** If the user's environment has `PUBLIC_SANITY_PROJECT_ID` set (check `.env.local` if present, never commit it), record `workflowStatus.cms = "complete"` and add a history entry; otherwise `"needs-credentials"` and a todo entry `{ id: "cms-sanity-credentials", phase: "cms", category: "integration", summary: "Provide PUBLIC_SANITY_PROJECT_ID and run pnpm studio:deploy per notes/cms-sanity-setup.md" }`.

#### 2c — `app_lite` (Supabase + optional Sanity)

Follow the app_lite steps in [`reference.md`](reference.md). Summary:

1. **Verify starter contract.** Confirm `supabase/migrations/0001_initial.sql` exists. Confirm the adapter factory at `src/lib/server/adapters/index.ts` and the Supabase repository at `src/lib/server/data/supabase/repository.ts` exist. If a migration is missing for a table the brief requires, write a new timestamp-prefixed migration file under `supabase/migrations/` (e.g. `0002_add_listings_extensions.sql`); leave `0001_initial.sql` untouched.
2. **Verify RLS.** Read every migration and confirm `ENABLE ROW LEVEL SECURITY` + at least one policy per operation used on every table. If any table is missing RLS or a policy, write the missing declaration into a new migration. See [`security-baseline#supabase`](../security-baseline/SKILL.md) for the policy shape per default table.
3. **Update `.env.example`.** Ensure it lists: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-only), feature flags (`PUBLIC_FEATURE_*`), and — if payments / donations — `PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY` (server-only), `STRIPE_WEBHOOK_SECRET` (server-only).
4. **Write `notes/cms-supabase-setup.md`** — step-by-step:
   - How to create the project (Supabase dashboard or `supabase init` locally), capture `SUPABASE_URL` + anon key + service-role key.
   - How to apply migrations: `pnpm db:push` (starter command) or the dashboard SQL editor.
   - How to verify RLS: the one-liner `select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace` + policy audit checklist.
   - How to seed initial data (if brief implies any seed records — e.g. listing categories, service types). Use `supabase/seed.sql` when the starter provides one.
   - How to configure Auth providers exactly matching `brief.integrations[]`; unused providers stay disabled.
   - Storage buckets: create the buckets referenced by the adapters; set public-read only where the starter's customizationContract says so.
   - (Payments) Stripe webhook endpoint URL (the starter's `/api/stripe/webhook`), webhook-secret environment variable, and how to test with `stripe trigger` CLI.
   - Health check commands the user runs before declaring the CMS ready.
5. **Write `notes/cms-setup.md`** — a short top-level index pointing at the Supabase doc (and Sanity doc if present).
6. **Optional Sanity branch.** If `plan.cmsMode.provider === "sanity"` OR `brief.cmsPreference === "sanity"`:
   - Write `notes/cms-sanity-setup.md` with a clear note that sveltekit-business **does not ship Sanity**. Adding Sanity to this project is a manual integration task: install `@sanity/client`, create a dedicated `src/lib/server/sanity.ts` fetcher, decide whether to re-use the adapter factory or sit beside it, and configure CORS / tokens exactly as in the editable_brochure setup doc.
   - Add a todo `{ id: "cms-sanity-integration", phase: "cms", category: "integration", summary: "Sanity was requested; this starter does not ship it. See notes/cms-sanity-setup.md to add it manually.", blocking: false }`.
   - Do not install packages or modify the adapter factory from this skill.
7. **Update marker.** If the user's `.env.local` has `PUBLIC_SUPABASE_URL` + anon key, mark `workflowStatus.cms = "complete"` and add a history entry. Otherwise `"needs-credentials"` with a `cms-supabase-credentials` todo.

### 3 — Never commit secrets

Search the project tree for likely secret values that may have been pasted by mistake:

- Grep for `pk_live_`, `sk_live_`, `sk_test_`, JWT-looking strings starting with `eyJ`, and Supabase URLs that include a trailing slug that looks like a project ref.
- Any hit in a committed file → stop, surface the path + line, and do not update the marker. Tell the user to rotate the key, remove it from the file, and move it to `.env.local`.
- `.env`, `.env.local`, `.env.*.local` must be in `.gitignore`. If the starter's `.gitignore` is missing one of these, append it.

### 4 — Re-render artifacts

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest --project <site-dir>
```

The manifest now reflects whatever CMS flags, env requirements, and todos this skill added.

### 5 — Smoke check

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check --project <site-dir>
```

Exit `0` expected. A CMS-wiring pass should not regress the smoke-check; if it does, investigate before marking complete.

### 6 — Report

Print to the user:

1. Branch taken: `none (brochure)`, `sanity (editable_brochure)`, `supabase (app_lite)`, or `supabase + sanity (app_lite)`.
2. Files written / updated, with paths.
3. Credentials state:
   - `complete` — every required env var appears in `.env.local` (not in git).
   - `needs-credentials` — list exactly which vars are still missing and point at the setup doc.
4. Open todos added (ids + summaries).
5. Next step:

   > Next: `/website-factory:qa-site <site-dir>`

## Do-nots

- **Do not** run `supabase db push`, `sanity deploy`, `sanity dataset import`, `pnpm install`, or `pnpm add`. Those are user decisions.
- **Do not** write real secret values anywhere. `.env.local` is the user's file and stays out of git. `.env.example` contains names + comments only.
- **Do not** mutate the starter's `supabase/migrations/0001_initial.sql` or the starter's core Sanity schema files (those ship versioned; edits break upgrade paths). Add a new timestamp-prefixed migration or a new schema file instead.
- **Do not** enable auth providers, payment methods, or storage buckets the brief did not ask for. Unused surface is attack surface.
- **Do not** touch `workflowStatus.build`, `qa`, or `deploy`. Each skill owns its own status write.
- **Do not** remove offline-mode fallbacks. `src/content/site.fallback.json` (astro-sanity) and the memory adapter seed (sveltekit-business) must keep working — they are the failsafe when credentials drop.
- **Do not** skip the secret sweep in step 3 because the CMS is "probably fine". Any committed secret blocks the skill.

## Checklist and reference

- [`reference.md`](reference.md) — per-provider runbook (Sanity, Supabase, optional Stripe) and the setup-doc templates.
- [`checklist.md`](checklist.md) — the pre-handoff gate per archetype branch.

## Related

- [`../cms-decision-rules/SKILL.md`](../cms-decision-rules/SKILL.md) — provider / archetype rules this skill follows.
- [`../security-baseline/SKILL.md`](../security-baseline/SKILL.md) — RLS, CORS, secret handling, webhook signing.
- [`../build-site/SKILL.md`](../build-site/SKILL.md) — upstream; the built site this skill wires CMS into.
- [`../qa-site/SKILL.md`](../qa-site/SKILL.md) — downstream; verifies the CMS wiring integrates cleanly with the site.
- [`../../starters/astro-sanity/starter.json`](../../starters/astro-sanity/starter.json), [`../../starters/sveltekit-business/starter.json`](../../starters/sveltekit-business/starter.json) — customization contracts with the CMS touchpoints this skill reads.
