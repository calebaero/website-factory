# Example workflow — Harbor & Vale Realty (real estate, `app_lite`)

End-to-end walkthrough of running `website-factory` against the included [`../briefs/realtor.json`](../briefs/realtor.json) brief. Harbor & Vale is a two-broker boutique real-estate practice on the northern Oregon coast — a realistic small-business site that *has* to talk to an MLS/IDX feed, carry compliance-sensitive disclaimers, and store inquiries durably. That combination forces `app_lite`.

> **What this example teaches.** How the archetype selector forces `app_lite` on a feed-driven brief, why a `cmsPreference: payload` is refused, how the Supabase migration + RLS check flow works in `add-cms`, and how `publishMode: staging` makes the pipeline stop at preview-ready rather than auto-promoting.

## The brief at a glance

- **Business:** Harbor & Vale Realty, two-broker boutique practice on the north Oregon coast.
- **Primary goal:** Qualified lead generation — valuation requests (sellers) + viewing requests (buyers).
- **Pages requested:** 12 (including dynamic listing detail + dynamic neighborhood detail).
- **Features requested:** `listings`, `search`, `map`, `contact-form`, `blog`, `newsletter-signup`, `testimonials`, `analytics`.
- **Stack preference:** `nextjs` (this will get re-routed).
- **CMS preference:** `payload` (this will get refused).
- **Listings:** `mls-idx`, ~120 active, hourly sync. Featured-list curation also desired.
- **Brand:** Calm coastal editorial (`#1F3A44` primary, `#F5EFE4` secondary, `#C9823B` accent), warm tone, quiet serif + humanist sans.
- **Compliance:** MLS/IDX required attribution and disclaimer on every listing detail + in the site footer.
- **Publish mode:** `staging`.

The full brief: [`../briefs/realtor.json`](../briefs/realtor.json).

## One-command run

```
/website-factory:run examples/briefs/realtor.json
```

The orchestrator detects a brief (via `briefVersion`) and drives the pipeline. Because `publishMode` is `staging`, `run` will stop at `deploy-preview`; running `--publish` later is a separate, operator-triggered step.

## Phase walk

### 1. `validate-brief` — clean

```
/website-factory:validate-brief examples/briefs/realtor.json --fix
```

Schema-valid. `--fix` would normalize brand color casing (already lowercase + 6-digit), confirms `briefVersion` + `createdAt`. Zero changes, zero errors, zero warnings.

### 2. `plan-site` — `ac-002` forces `app_lite`; two preferences get overridden

```
/website-factory:plan-site examples/briefs/realtor.json
```

Delegates to `site-planner`. The archetype selector walks the rules in priority order:

- **`ac-002`** (priority 10) — `listingNeeds.enabled = true` AND `listingNeeds.source = "mls-idx"` → **pick `app_lite`**. Stops here; no lower-priority rule runs.
- `ac-001` would also have fired had any of `members-login | e-commerce | booking | donations` been requested — they weren't.
- `ac-004` would also have fired on `dataComplexity: "relational"` — independently supports `app_lite`.

The plan then consults the allowlists:

- **`cms-rr-al-unsupported-cms`** (warn) — `cmsPreference: "payload"` is not in `app_lite.cms.allowed = ["none", "sanity"]`. Resolution offered to the operator:
  - **(a) `cmsPreference: "none"`** — all content (marketing copy + listings + featured flags) in Supabase. Simplest.
  - **(b) `cmsPreference: "sanity"` (hybrid)** — Sanity for unauthenticated marketing pages (home, about, neighborhoods, journal); Supabase for listings, inquiries, and any authenticated/data pages. This is the archetype's hybrid mode.

  The planner defaults to `(b) hybrid` because the brief has a Journal requirement + broker bios + neighborhood guides that the client will want to edit without a developer, while listings + inquiries belong in Supabase.

- **`rr-stack-off-archetype`** (warn) — `technologyStackPreference: "nextjs"` is not a supported starter. The archetype's starter is `sveltekit-business`. Proceeding with SvelteKit; override only if you intend to deviate from the plugin's supported stack.

Planner writes:

| Artifact | Content highlights |
| --- | --- |
| `site-plan.json` | `archetype: "app_lite"`, `chosenStarter: "sveltekit-business"`, `cmsChoice: "sanity"` (hybrid), `hostingPlan.platform: "vercel"`, 12 routes, feature flags (`LISTINGS=true`, `INQUIRIES=true`, `AUTH=false`, `PAYMENTS=false`, `EVENTS=false`). Risks: `risk-mls-idx-ingest-cadence`, `risk-idx-disclaimer-surface`, `risk-hybrid-cms-line`. Rule citations: `ac-002`, `ac-004`, `cms-rr-al-unsupported-cms`, `rr-stack-off-archetype`. |
| `site-map.md` | Route tree including `/listings` + `/listings/[slug]` + `/neighborhoods` + `/neighborhoods/[slug]` + `/sold` + `/sellers` + `/buyers` + `/about` + `/testimonials` + `/journal` + `/journal/[slug]` + `/contact` + `/api/health`. `/account`, `/api/stripe/webhook` scaffolded but flag-off. |
| `content-model.json` | **Supabase tables:** `listings` (with `town`, `status`, `featured`, `mls_id`, `price`, `beds`, `baths`, `sqft`, `lat`, `lng`, `photos jsonb`, `description`, `disclaimer_required boolean default true`); `neighborhoods` (per-town market stats, slug, cover image); `inquiries` (buyer + seller + generic, zod-validated); `pages` (simple marketing content for About / For Sellers / For Buyers — mirrored from Sanity in hybrid mode). **Sanity document types:** `siteSettings`, `homePage`, `neighborhoodPage` (editable per-town guide content), `journalPost`, `author`, `testimonial`, `faqItem`, `galleryImage`. |
| `design-tokens.json` | Primary `#1f3a44`, secondary `#f5efe4`, accent `#c9823b`, background `#fbf8f2`, text `#1c1c1a`, ink = text. Typography: Fraunces / Inter / none with `comfortable` scale. `designStyle: editorial`, `motionLevel: subtle`. Zero `missingColorAnchors`. |
| `implementation-backlog.md` | 27 items — MLS/IDX adapter with sync-status marker, IDX disclaimer component (rendered in listing detail + footer), per-town neighborhood page with market-stats block, featured-flag filter on home page, mortgage-estimate calculator (client-only, no personal data persisted), Mailchimp newsletter wiring, Calendly embed on `/contact`, photo day for two brokers + four town covers, hybrid Sanity/Supabase boundary documentation. |

Orchestrator presents the plan, flagging the two overrides (CMS, stack) explicitly for operator approval. Operator confirms the hybrid-CMS route. Moving on.

### 3. `scaffold-site` — `sveltekit-business` into `~/websites/harbor-and-vale/`

```
# Invoked by run. Equivalent stand-alone:
/website-factory:scaffold-site examples/briefs/realtor.json
```

Runs the full 7-stage pipeline via `bin/wf-create-site`:

```
validate-brief → select-archetype → create-site → copy-starter → apply-brief → render-manifest → smoke-check
```

Copies `starters/sveltekit-business/` into `~/websites/harbor-and-vale/`. Apply-brief patches:

- `src/lib/content/site.fallback.json` — `business.name` = "Harbor & Vale Realty", `business.tagline` = "Boutique real estate on the north Oregon coast.", `nav.primary` = [Home, Listings, Neighborhoods, For Sellers, For Buyers, About, Journal, Contact], `cta.primary` = { label: "Request a home valuation", href: "/sellers#valuation-form", kind: "request-quote" }, `toneOfVoice` = "warm", `motionLevel` = "subtle", `serviceArea` = { scope: "local", regions: ["Astoria, OR", "Seaside, OR", "Cannon Beach, OR", "Manzanita, OR", "Gearhart, OR", "Hammond, OR"] }.
- `src/styles/tokens.css` — `--color-primary`, `--color-secondary`, `--color-accent`, `--color-background`, `--color-text`, `--color-ink` rewritten.
- `package.json` — `name` = "harbor-and-vale-site".
- `.env.example` — adds `PUBLIC_FEATURE_LISTINGS=true`, `PUBLIC_FEATURE_INQUIRIES=true`, `PUBLIC_FEATURE_EVENTS=false`, `PUBLIC_FEATURE_AUTH=false`, `PUBLIC_FEATURE_PAYMENTS=false`, placeholders for Supabase, Sanity, Mailchimp, Calendly, Google Maps + GA.
- `.website-factory-project.json` — marker with `projectSlug: harbor-and-vale`, `productionArchetype: app_lite`, `chosenStarter: sveltekit-business`, `cmsChoice: sanity`, `workflowStatus.*` up to `smokeCheck = complete`.
- `marker.todo[]` — one per page, `brand-logo` flagged `complete` (Dropbox full/stacked/mark-only), `brand-images` flagged `partial` (need team shoot + four town covers), `feature-listings` (with MLS/IDX adapter subtask), `feature-search`, `feature-map`, `feature-contact-form`, `feature-blog`, `feature-newsletter-signup`, `feature-testimonials`, `feature-analytics`, `data-supabase-migration`, `cms-sanity-hybrid`, `legal-privacy-policy`, `legal-terms-of-service`, `legal-accessibility-statement`, `compliance-idx-disclaimer`.

Smoke check passes. `pnpm install && pnpm build` works offline — Supabase URL blank → `MemoryDataAdapter` serves seed listings, Sanity project id blank → `site.fallback.json` serves marketing content.

### 4. `build-site` — routes, adapters, disclaimer, feature flags

```
/website-factory:build-site ~/websites/harbor-and-vale
```

Delegates to `frontend-implementer`. Writes:

- **Routes.** `src/routes/+page.svelte` (home: hero + featured-listings + neighborhoods-grid + valuation-cta + testimonial-strip + latest-journal), `src/routes/listings/+page.svelte` (filter-bar + map-toggle + listing-grid + load-more) + `src/routes/listings/[slug]/+page.svelte` (photo-carousel + key-facts + description + map + mortgage-estimate + agent-card + similar-listings + IDX disclaimer block), `src/routes/neighborhoods/+page.svelte` + `src/routes/neighborhoods/[slug]/+page.svelte` (per-town page reading market-stats from Supabase + guide content from Sanity), `src/routes/sold/+page.svelte`, `src/routes/sellers/+page.svelte` (pitch + process + valuation form action), `src/routes/buyers/+page.svelte` (pitch + process + buyer form action), `src/routes/about/+page.svelte`, `src/routes/testimonials/+page.svelte`, `src/routes/journal/+page.svelte` + `src/routes/journal/[slug]/+page.svelte`, `src/routes/contact/+page.svelte` (map + office-info + form + calendly-embed). `+page.server.ts` / form-action files wire each form.
- **Adapters.** `src/lib/server/adapters/listings.ts` — `ListingsAdapter` interface with `SupabaseListingsAdapter` (real) + `MemoryListingsAdapter` (seed fallback). The MLS/IDX adapter is a thin wrapper around a nightly/hourly ingest script — the adapter reads from Supabase, not from MLS directly.
- **IDX disclaimer.** `src/lib/components/IdxDisclaimer.svelte` renders on every listing detail page, on `/listings` footer, and in the global site footer. Text stub sourced from `src/lib/compliance/idx-disclaimer.md` — the operator edits this file with the exact disclaimer text from the client's MLS agreement.
- **Inquiry pipeline.** Reuses the starter's honeypot + min-fill-time + zod + IP-hash pipeline. Three form actions: `/sellers?/valuation`, `/buyers?/inquire`, `/contact?/send`. All three write to `inquiries` with a `kind` discriminator.
- **Feature flags.** `LISTINGS=true` makes `/listings` + `/neighborhoods` render; `INQUIRIES=true` enables the three form actions; `AUTH=false` causes `/account*` to 404 (not 500); `PAYMENTS=false` keeps `/api/stripe/webhook` as a stub that returns `405` on POST.
- **Mortgage-estimate calculator.** Client-only `src/lib/components/MortgageEstimate.svelte` — pure JS, no network, no persistence. Present in listing detail.
- **Content generation.** `contentSource: "mixed"` + `toneOfVoice: "warm"` — real body copy drafted for home, About, For Sellers, For Buyers, neighborhood stubs (four towns). Leaves `[REPLACE_WITH_TEAM_PHOTO_*]` (2 tokens — one per broker) + `[REPLACE_WITH_TOWN_COVER_*]` (4 tokens) on image references.

JSON-LD added: `RealEstateAgent` (with serviceArea + `areaServed` as an array of the six towns) on `/`, `BreadcrumbList` on every non-home page, `Residence` on each listing detail render (built from the Supabase row), `Article` on each journal post.

`workflowStatus.build = complete`.

### 5. `add-cms` — Supabase migration + RLS + hybrid Sanity setup

```
/website-factory:add-cms ~/websites/harbor-and-vale
```

Archetype is `app_lite` → route to the Supabase branch (primary) + Sanity branch (hybrid). Delegates to `cms-integrator`.

**Supabase side.** Reads `supabase/migrations/0001_initial.sql` (ships with the starter; creates `pages`, `inquiries`, `events`, `listings`). Writes `supabase/migrations/0002_harbor_and_vale.sql` that:

- Adds `listings.mls_id text`, `listings.town text`, `listings.featured boolean default false`, `listings.disclaimer_required boolean default true`, `listings.photos jsonb default '[]'::jsonb`, `listings.lat numeric`, `listings.lng numeric`, `listings.status text check (status in ('active','pending','sold','archived'))`, `listings.sold_at timestamptz`.
- Creates `neighborhoods` table: `slug text primary key`, `town text not null`, `display_name text`, `market_stats jsonb`, `cover_image text`, `updated_at timestamptz default now()`.
- Seeds 4 `neighborhoods` rows (Astoria, Seaside, Cannon Beach, Manzanita) with stub market-stats JSON.
- Seeds 6 placeholder `listings` rows across the four towns, with `disclaimer_required = true`.
- Enables RLS on every table. Writes policies:
  - `listings`: `SELECT USING (status in ('active','pending','sold'))` for anon; no insert/update/delete from anon.
  - `neighborhoods`: `SELECT USING (true)` for anon; no writes from anon.
  - `pages`: `SELECT USING (true)` for anon.
  - `inquiries`: `INSERT WITH CHECK (true)` for anon (rate-limited upstream in the form action); no anon SELECT.

Writes `notes/cms-supabase-setup.md`:

> 1. `supabase login` — auth against the operator's Supabase account.
> 2. `supabase projects create harbor-and-vale --org <org-id> --region us-west-1 --db-password <strong>` — or pick an existing project.
> 3. `supabase link --project-ref <ref>` from inside `~/websites/harbor-and-vale/`.
> 4. `supabase db push` — applies both `0001_initial.sql` and `0002_harbor_and_vale.sql`.
> 5. Verify RLS in the Supabase dashboard → Authentication → Policies. Every table should show `RLS enabled`; `inquiries` should have exactly one INSERT policy and no SELECT policy.
> 6. Bind env vars in Vercel (or your chosen host): `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`. `SUPABASE_SERVICE_ROLE_KEY` only for server-side functions — never `PUBLIC_`-prefixed.
> 7. **MLS/IDX ingest.** The plugin does not run MLS sync for you. The brief specifies Showcase IDX; the operator either keeps that (using its rendered widget) or switches to a feed-friendly IDX vendor (Spark API, iHomefinder, etc.) and wires a nightly/hourly ingest into `listings` via a Supabase Edge Function or a separate worker. See [`../skills/add-cms/ingest-patterns.md`](../skills/add-cms/ingest-patterns.md) if present; otherwise propose the pattern in `notes/mls-idx-ingest-plan.md` before going live.
> 8. Legal review — the IDX disclaimer text in `src/lib/compliance/idx-disclaimer.md` must match the client's RMLS/WCMLS agreement verbatim.

**Sanity side (hybrid).** Writes `sanity-seed.ndjson` with: `siteSettings`, `homePage`, 4 `neighborhoodPage` (one per featured town — keeps guide content editable), 3 `journalPost` (starter drafts on market trends), 2 `author` (one per broker), 4 `testimonial` (placeholder quotes by client type), 4 `faqItem`, 4 `galleryImage` referencing the `[REPLACE_WITH_TOWN_COVER_*]` tokens.

Adds a **hybrid-line** note to `notes/cms-sanity-setup.md`:

> In hybrid mode, the rule is: Sanity owns unauthenticated marketing content (home tagline, About copy, neighborhood guides, journal posts, testimonials, FAQ); Supabase owns listings, neighborhoods market-stats, inquiries, and everything structured/transactional. When both systems can answer a field (e.g., "neighborhood description"), the Svelte page reads from Sanity for the *guide* and from Supabase for the *stats* — never mixes both into one block.

Since `PUBLIC_SUPABASE_URL` and `PUBLIC_SANITY_PROJECT_ID` are still unset, `workflowStatus.cms = "needs-credentials"`. Build still passes — `MemoryListingsAdapter` + `site.fallback.json` carry every route.

### 6. `qa-site` — a11y, RLS, secrets, IDX disclaimer surface

```
/website-factory:qa-site ~/websites/harbor-and-vale
```

Mechanical half:

- `smoke-check` → clean.
- Token sweep: 6 tokens remaining (2 team photos + 4 town covers) → `medium` finding.
- Secret sweep → clean. `SUPABASE_SERVICE_ROLE_KEY` never referenced in client-side code.
- `.gitignore` covers `.env*`, `*.pem`, `*.key`, `supabase/.temp/`.
- `pnpm check` + `pnpm build` → clean.
- `pnpm audit` → 0 high/critical.
- RLS dump (from `0001_initial.sql` + `0002_harbor_and_vale.sql`) → every table has RLS enabled.

Claude review (`qa-auditor`):

- **`qa-sec-rls`** — PASS. `listings`, `neighborhoods`, `pages`, `inquiries` all have explicit policies; anon only gets what the routes need (SELECT on public tables, INSERT on inquiries).
- **`qa-secret-exposed`** — PASS. No `service_role` JWT or `sk_live_`/`sk_test_` strings anywhere outside `.env.example`.
- **`qa-compliance-idx-disclaimer`** — PASS. `IdxDisclaimer.svelte` rendered on `/listings`, `/listings/[slug]`, global footer, and the `listings` fallback page. Disclaimer source file (`src/lib/compliance/idx-disclaimer.md`) exists but contains the stub text — flagged separately as a content-fill task, not a compliance failure.
- **`qa-a11y-focus-visible`** (low) — 2 interactive elements missing visible focus rings (mobile filter toggle on `/listings`; mortgage-estimate "copy to clipboard" button on listing detail). Suggestion: add `focus-visible:ring-2 focus-visible:ring-accent`.
- **`qa-content-placeholder-check`** (medium × 6) — `[REPLACE_WITH_TEAM_PHOTO_*]` + `[REPLACE_WITH_TOWN_COVER_*]`. Not critical — fallback SVG + alt text render.
- **`qa-seo-jsonld-present`** — PASS. `RealEstateAgent` on `/`, `Residence` on listing detail, `Article` on journal posts.
- **`qa-cta-form-spam-guard`** — PASS. Three form actions (`valuation`, `inquire`, `send`) all have honeypot + min-fill-time + zod + IP-hash.
- **`qa-sec-hybrid-cms-line`** (low) — the neighborhood detail page reads both Sanity (`neighborhoodPage.guide`) and Supabase (`neighborhoods.market_stats`). Source-of-truth boundary is clean — Sanity never overrides market-stats, Supabase never owns the prose guide. Flagged for documentation only.

Decision: zero `critical`, zero `high` → `pass-with-warnings`.

Writes `qa-report.json` (schema-valid), `qa-report.md`, `fix-list.md` (the 6 image tokens + 2 focus-ring fixes + IDX disclaimer text fill + hybrid-CMS boundary note).

### 7. `deploy-preview` — Vercel config + preview URL handoff

```
/website-factory:deploy-preview ~/websites/harbor-and-vale
```

Host picked from `plan.hostingPlan.platform = vercel` (brief's `hostingPlatform: vercel` confirms). Writes:

- `vercel.json` with CSP extended for `*.supabase.co`, `cdn.sanity.io`, `*.api.sanity.io`, `maps.googleapis.com`, `*.googleapis.com`, `*.gstatic.com` (for Google Maps tiles), `assets.calendly.com`, `*.calendly.com` (for the scheduling embed), `*.list-manage.com` (for Mailchimp). HSTS preload, X-Content-Type-Options, X-Frame-Options DENY, Referrer-Policy `strict-origin-when-cross-origin`, Permissions-Policy with geolocation on (listings map centering).
- `public/_headers` mirroring the above for Netlify/CF operators.
- `.env.preview.example`:
  ```
  # Public (safe to prefix with PUBLIC_ — shipped to the browser)
  PUBLIC_SUPABASE_URL=                     # required — from supabase projects create
  PUBLIC_SUPABASE_ANON_KEY=                # required — anon/public key from the Supabase dashboard
  PUBLIC_SANITY_PROJECT_ID=                # required when hybrid CMS is on
  PUBLIC_SANITY_DATASET=production
  PUBLIC_FEATURE_LISTINGS=true
  PUBLIC_FEATURE_INQUIRIES=true
  PUBLIC_FEATURE_EVENTS=false
  PUBLIC_FEATURE_AUTH=false
  PUBLIC_FEATURE_PAYMENTS=false
  PUBLIC_GOOGLE_MAPS_API_KEY=              # required if listings map is on
  PUBLIC_MAILCHIMP_EMBED_URL=              # Mailchimp subscribe URL
  PUBLIC_CALENDLY_URL=                     # e.g. https://calendly.com/harbor-and-vale
  PUBLIC_PLAUSIBLE_DOMAIN=harborandvale.com

  # Server-only (DO NOT prefix with PUBLIC_)
  SUPABASE_SERVICE_ROLE_KEY=               # server-side ingest only; never client-exposed
  SANITY_API_READ_TOKEN=                   # Viewer-scope token for hybrid CMS reads
  # STRIPE_SECRET_KEY=                     # off — PAYMENTS flag is false
  # STRIPE_WEBHOOK_SECRET=                 # off — PAYMENTS flag is false
  ```
- `notes/deploy-vercel-setup.md` walking the operator through `vercel link`, `vercel env add` for each var, and `vercel deploy` for the preview URL.
- `notes/deploy-summary.md` with a "PREVIEW URL: (fill in)" placeholder.

`workflowStatus.deploy = "needs-credentials"` (Supabase + Sanity + Google Maps vars still unbound). `run` stops with:

```
Preview config written. Bind PUBLIC_SUPABASE_URL + PUBLIC_SUPABASE_ANON_KEY + PUBLIC_SANITY_PROJECT_ID + PUBLIC_GOOGLE_MAPS_API_KEY + PUBLIC_MAILCHIMP_EMBED_URL + PUBLIC_CALENDLY_URL + SANITY_API_READ_TOKEN in Vercel (see notes/deploy-vercel-setup.md), run `vercel deploy`, paste the resulting URL into notes/deploy-summary.md, then re-run `/website-factory:run ~/websites/harbor-and-vale` to continue.
```

### Operator action (outside the plugin)

1. Runs `supabase login && supabase projects create harbor-and-vale …`, captures the project ref.
2. Runs `supabase link --project-ref <ref> && supabase db push` — both migrations apply cleanly.
3. Verifies RLS policies in the Supabase dashboard — four tables, policy counts match the spec.
4. Runs `cd sanity && pnpm install && pnpm sanity login && pnpm sanity init --create-project "Harbor & Vale" --dataset production`. Imports `pnpm sanity dataset import sanity-seed.ndjson production --replace`.
5. Talks to the client's RMLS/WCMLS contact, pastes the *exact* required disclaimer text into `src/lib/compliance/idx-disclaimer.md`. Commits.
6. Sets up a nightly MLS/IDX ingest (Supabase Edge Function with a scheduled trigger, or an external worker) reading from the client's IDX vendor and upserting into `listings`. Writes the plan into `notes/mls-idx-ingest-plan.md` first, ships it second.
7. Schedules the photo day; takes 2 broker portraits + 4 town cover shots. Replaces the `[REPLACE_WITH_*]` tokens in `site.fallback.json` and uploads the town covers as `galleryImage` in Sanity.
8. Binds all env vars in Vercel (public + server-only).
9. `vercel deploy` — preview URL `https://harbor-and-vale-<hash>.vercel.app` returned.
10. Smoke-tests the preview: listings render (seeded rows until the MLS ingest lands), neighborhood pages show guide + stats, valuation form submits into `inquiries`, IDX disclaimer visible on listing detail + footer.
11. Updates `notes/deploy-summary.md` with the URL.

### Resume — `workflowStatus.deploy` flips to `preview-ready`

```
/website-factory:run ~/websites/harbor-and-vale
```

Orchestrator re-reads the marker. `deploy` now resolves to `preview-ready` (operator pasted the URL). Everything earlier is `complete` / `pass-with-warnings`. Because `publishMode: "staging"`, the orchestrator does **not** auto-run publish. It reports:

```
Preview ready on vercel. See notes/deploy-summary.md.
publishMode = "staging" — production promotion is a separate, operator-triggered step.
When the client has signed off on the preview, re-run with --publish to open the publish-site gate.
```

### 8. `publish-site` — confirmation-gated promote (when the client is ready)

```
/website-factory:run ~/websites/harbor-and-vale --publish
```

Orchestrator hits `publish-site`. The skill refuses unless every gate passes:

- `qa.status = pass-with-warnings` → OK.
- `notes/deploy-summary.md` has a reachable URL → OK (operator typed "yes" when asked to confirm).
- `workflowStatus.deploy = preview-ready` → OK.
- `marker.deployHost = vercel` matches `plan.hostingPlan.platform` → OK.
- `marker.cms.status = complete` → OK (Supabase + Sanity both resolved; no lingering `needs-credentials`).
- Operator types the confirmation phrase exactly:
  ```
  publish harbor-and-vale to production
  ```

Writes `notes/publish-runbook.md` (promote command, DNS swap, post-launch MLS sync confirmation), `notes/publish-checklist.md` (legal review of the final IDX disclaimer text; Calendly link tested; Google Analytics receiving events; first nightly MLS ingest confirmed after production deploy), and after the operator runs the promote command + confirms in-conversation, `notes/publish-summary.md`.

`workflowStatus.publish = "published"`. `workflowStatus.run = "published"`. Site is live at `https://harborandvale.com`.

## What was hard on this one

1. **Two preference overrides at `plan-site`.** The brief asked for Next.js + Payload. Neither is on the plugin's menu. The planner refused both with explicit citations (`rr-stack-off-archetype` + `cms-rr-al-unsupported-cms`), proposed the hybrid Sanity/Supabase route, and let the operator confirm before scaffolding. The documentation reflex — write down the override, the alternative, the citation — kept the override from being silent.
2. **The MLS/IDX compliance surface.** This is the piece of the brief the plugin *cannot* fully automate. The plugin writes the IDX disclaimer component, scaffolds the `listings` table with a `disclaimer_required` flag, and puts the exact-disclaimer-text task in front of the operator with a legal-review gate. But the actual disclaimer text comes from the client's MLS agreement — a human reads it, pastes it, and commits. QA verifies the disclaimer *component* is wired everywhere it needs to be; it does not verify the *text* is correct. That's the right split.
3. **Hybrid-CMS boundary discipline.** In hybrid mode, every page that touches both systems needs an explicit rule about which system owns which field. The planner wrote that rule into `notes/cms-sanity-setup.md` and QA flagged it for visible documentation. The site doesn't pretend both systems can answer any field — neighborhood guide is Sanity, neighborhood stats is Supabase, full stop.
4. **`publishMode: staging` stopped the auto-run.** The `run` orchestrator respected the brief's staging intent and did not roll past `deploy-preview`. Production promotion is an explicit second `--publish` invocation after client sign-off. That's the brief's signal, not the plugin's — if a client had `publishMode: production` the same pipeline would have continued.
5. **MLS/IDX ingest is operator territory.** The plugin deliberately does not run a live MLS sync. The brief assumes an IDX vendor; the operator wires the cron/webhook that moves vendor data into the `listings` table. The plugin writes the table, the RLS policies, the disclaimer component, and the adapter — ingest is the last mile the human owns.

## Takeaways

- **Feed-driven data flips the archetype.** `listingNeeds.source = "mls-idx"` alone is enough to force `app_lite` via `ac-002`. No other signal matters once the ingest requirement lands.
- **Stack and CMS preferences are advisory.** The brief's `nextjs` + `payload` preferences were surfaced, refused, and replaced with the plugin's supported path (`sveltekit-business` + Sanity/Supabase hybrid) — with the operator's explicit approval, never silently.
- **RLS is non-negotiable on `app_lite`.** Every `app_lite` migration enables RLS on every table; `qa-sec-rls` blocks `critical` if any table ships without a policy. Compliance-sensitive projects (real estate, healthcare, finance) need this to be a default, not an add-on.
- **The confirmation phrase is still the last gate.** Even with `publishMode: staging` + an extra `--publish` invocation, production only happens after the operator types `publish harbor-and-vale to production`. Exactly one pathway, typed by a human.

## Related

- [`../briefs/realtor.json`](../briefs/realtor.json) — the source brief.
- [`../../docs/usage.md`](../../docs/usage.md) — happy-path narrative.
- [`../../docs/workflows.md#branch-3--app_lite`](../../docs/workflows.md#branch-3--app_lite) — archetype-specific rules.
- [`../../starters/sveltekit-business/README.md`](../../starters/sveltekit-business/README.md) — the starter's full contract.
- [`music-venue.md`](music-venue.md) — `editable_brochure` companion walkthrough.
