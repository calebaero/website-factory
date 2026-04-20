# Workflows

The three production archetypes (`brochure`, `editable_brochure`, `app_lite`) share the same pipeline skills but diverge sharply at three phases: **plan** (which starter + which CMS), **build** (what code actually gets written), and **add-cms** (which data layer gets wired, if any). This doc walks each archetype's branch end-to-end so you know what to expect before you run the pipeline.

> **The factory refuses to freelance.** Every project is one of these three. If a brief implies a fourth stack (Next.js, Nuxt, WordPress, Webflow, Contentful, Payload), `select-archetype` emits a refusal rule (`rr-*`) with remediation. Override only when you're consciously fighting the default — see [`../config/archetypes.json`](../config/archetypes.json).

## Picking a branch

| Signal in the brief | Archetype | Why |
| --- | --- | --- |
| Client never edits content; ≤25 pages; no accounts/data/payments. | `brochure` | Static-first, fastest + cheapest. `ac-001` picks it. |
| Client edits content on a regular cadence; ≥10 pages, blog, or events; no accounts/payments. | `editable_brochure` | Adds Sanity studio without adding a database. `ac-010` picks it. |
| Anything needs persisted data (inquiries → DB, user accounts, payments, listings feeds). | `app_lite` | Adds Supabase + optional Stripe. `ac-002` picks it. |

The selector also looks at `requiredFeatures`. A brief with `ticketing` / `booking` / `members-login` / `e-commerce` / `donations` forces `app_lite` (`fc-*` feature-compatibility rules). A brief with only `contact-form` / `blog` / `gallery` / `faq` / `testimonials` stays on `brochure` unless the content volume or editability argument pushes up.

## Branch 1 — `brochure`

### Shape

Astro v6 + TypeScript + Tailwind v4, static, no CMS, no database. Starter: [`astro-brochure`](../starters/astro-brochure/).

- Content lives in Astro content collections under `src/content/`.
- Every page is generated at build time.
- Contact forms POST to a third-party endpoint (Formspree / Getform / Netlify Forms) with honeypot + min-fill-time guards.
- Host config ships for Vercel, Netlify, and Cloudflare Pages (pick at deploy time).

### Pipeline

| Phase | What happens | Notable refusals |
| --- | --- | --- |
| `plan-site` | Selects `brochure`. Chooses `astro-brochure` starter. `site-plan.cmsChoice = "none"`. `design-tokens.json` gets the brand's colors + typography. | `rr-brochure-too-many-pages` when `pagesRequired.length > 25`. `fc-needs-data` when a required feature needs persistence. |
| `scaffold-site` | Copies `astro-brochure/` into `<workspace-root>/<slug>/`. Writes marker + four artifacts (`site-manifest.json`, `content-seed.json`, `design-tokens.json`, `build-status.md`). Patches `tokens.css`, `site.json`, `package.json` from the brief. | `copy-starter` refuses non-empty dest without a marker unless `--force`. |
| `build-site` | Fills out each page from `content-seed.json`. Replaces `[REPLACE_WITH_*]` tokens with real copy when `contentSource` allows AI drafting. Wires the contact form to `PUBLIC_CONTACT_ENDPOINT`. | — |
| `add-cms` | **No-op.** Sets `workflowStatus.cms = "skipped"`. | `cms-rr-brochure-no-cms` if the brief explicitly asks for a CMS. |
| `qa-site` | Runs mechanical checks (smoke-check, token sweep, secret sweep, `pnpm check`, `pnpm build`). Claude review covers a11y, content hierarchy, SEO, conversion paths, security. | Any `critical` finding blocks. |
| `deploy-preview` | Writes `vercel.json` / `netlify.toml` / `public/_headers` depending on host. `.env.preview.example` lists `PUBLIC_CONTACT_ENDPOINT` + analytics keys as comments only. | `rr-deploy-qa-fail` when QA status is `fail`. |
| `publish-site` | Operator types `publish <slug> to production`. Promote happens via the host's CLI. | `rr-publish-*` family — every gate above. |

### What doesn't happen

- No Sanity installation. The `editable_brochure` starter's `/studio` route doesn't exist here.
- No Supabase migrations. The `app_lite` starter's `supabase/` tree doesn't exist here.
- No Stripe webhooks.
- No user accounts, no `/account` route, no auth.
- No persisted inquiries — the contact form posts outbound to a form relay.

### Signal that you picked the wrong branch

If you find yourself wanting:

- A blog the client updates without a developer → upgrade to `editable_brochure` (re-plan).
- A filterable events calendar → upgrade to `editable_brochure` (the starter's CMS models events).
- Paid tickets, bookings, or member accounts → upgrade to `app_lite`.

Re-running `/website-factory:run sites/<slug>/site-brief.json --from=plan-site` after editing the brief re-picks the archetype.

## Branch 2 — `editable_brochure`

### Shape

Astro v6 + TypeScript + Tailwind v4 on the public side, Sanity v5 studio in an isolated `sanity/` package. Starter: [`astro-sanity`](../starters/astro-sanity/).

- 10 document types (`siteSettings`, `homePage`, `page`, `service`, `post`, `author`, `teamMember`, `testimonial`, `faqItem`, `galleryImage`) + 9 object types.
- Studio runs standalone (`pnpm studio:dev`) **or** embedded at `/studio` via `@sanity/astro`.
- Offline-first: builds succeed with zero Sanity credentials by reading `src/content/site.fallback.json` + local MDX legal pages. This is load-bearing for QA — `scaffold-site` verifies the first `pnpm build` passes before CMS wiring even happens.
- Flexible CMS-authored pages via a catch-all `[slug].astro` route (with a RESERVED set of hard-coded routes).

### Pipeline

| Phase | What happens | Notable refusals |
| --- | --- | --- |
| `plan-site` | Selects `editable_brochure`. Starter: `astro-sanity`. `site-plan.cmsChoice = "sanity"`. Writes `content-model.json` with the 10-type contract — per-page which types to seed. | `cms-rr-eb-non-sanity` if `cmsPreference` is not `sanity` (Contentful, Payload, WordPress rejected). `fc-needs-auth` / `fc-needs-payments` forces upgrade to `app_lite`. |
| `scaffold-site` | Copies `astro-sanity/`. Sanity package is installed alongside the Astro public side but isolated — the Astro build doesn't need a Sanity token. | — |
| `build-site` | Implements the public routes (`index`, `about`, `services` index + detail, `faq`, `gallery`, `team`, `blog` index + detail, `contact`, legal, `404`). Fallback content sits in `src/content/site.fallback.json` + content collections. Flex-page catch-all written for CMS-authored pages. | — |
| `add-cms` | Seeds Sanity documents from `content-model.json`. Writes `notes/cms-sanity-setup.md` with: the studio URL, how to deploy the studio, how to mint `SANITY_API_READ_TOKEN` (server-only — never `PUBLIC_`-prefixed), CORS origins. | `workflowStatus.cms = "needs-credentials"` when `PUBLIC_SANITY_PROJECT_ID` is empty. The skill won't write the project ID for you. |
| `qa-site` | Runs the standard mechanical + Claude review. Also checks: every page kind has its JSON-LD block; `/studio` is disallowed in `robots.txt`; CSP includes `cdn.sanity.io` + `*.api.sanity.io`; `SANITY_API_READ_TOKEN` never has the `PUBLIC_` prefix. | `qa-sec-sanity-token-scope` as `critical` if a public-prefixed Sanity token is referenced. |
| `deploy-preview` | Writes host config with CSP extended for Sanity CDN + API. `.env.preview.example` lists `PUBLIC_SANITY_PROJECT_ID`, `PUBLIC_SANITY_DATASET`, `SANITY_API_READ_TOKEN`. | `rr-deploy-qa-fail`. `needs-credentials` when any Sanity var isn't bound in the host. |
| `publish-site` | Same confirmation contract. Client is handed studio access + the production URL. | `rr-publish-cms-missing-creds` when `cms` status is still `needs-credentials` and any reader runtime requires Sanity to render. |

### Two-package build contract

The starter ships a specific two-package layout with deliberate boundaries:

```
<site-dir>/
├── src/           ← Astro public site (what gets deployed)
│   └── content/
│       └── site.fallback.json   ← offline-mode content
└── sanity/        ← Sanity studio (deployed separately)
    ├── sanity.config.ts
    ├── schemas/
    └── structure.ts
```

`add-cms`:
- **Must not** commit any token or project ID into the deployed public-side code.
- **Must** seed documents via the Sanity HTTP API or a `sanity dataset import` command in the setup doc — it does not execute that command itself.
- **Must** preserve the offline fallback contract. If `PUBLIC_SANITY_PROJECT_ID` is unset after add-cms runs, builds still succeed off the fallback.

See [`../starters/astro-sanity/README.md`](../starters/astro-sanity/README.md) for the full contract.

### Signal that you picked the wrong branch

- Need user accounts → upgrade to `app_lite`.
- Need paid checkout or donations → upgrade to `app_lite`.
- Listings come from a live feed (MLS/IDX, ticketing API) → upgrade to `app_lite`. `editable_brochure` listings are CMS-curated.

## Branch 3 — `app_lite`

### Shape

SvelteKit 2 + Svelte 5 (runes) + TypeScript + Tailwind v4 on the public side. Supabase for data/auth/storage (default). Stripe as an extension point (optional dep, payments-flag-gated). Starter: [`sveltekit-business`](../starters/sveltekit-business/).

- Adapter-based: every external dependency lives behind a narrow interface in `src/lib/server/adapters/` (`data.ts`, `auth.ts`, `storage.ts`, `payments.ts`). Swapping Supabase for something else is a one-file change.
- Feature flags: `PUBLIC_FEATURE_EVENTS | LISTINGS | INQUIRIES | AUTH | PAYMENTS` control visibility and routing. A flag that's off hides the nav link and 404s the routes.
- Offline-first: when `PUBLIC_SUPABASE_URL` is blank, the DataAdapter resolves to a MemoryDataAdapter that serves seed events/listings/pages from `src/lib/server/data/memory/seed.ts`. First `pnpm dev` works on a fresh checkout.
- Inquiry pipeline (honeypot + min-fill-time + zod-parsed + IP-hashed) drops into Supabase when configured, falls back to in-memory otherwise.
- Optional Sanity for marketing content — the "hybrid" mode. If turned on, the line is: Sanity for unauthenticated marketing pages, Supabase for authenticated/data pages.

### Pipeline

| Phase | What happens | Notable refusals |
| --- | --- | --- |
| `plan-site` | Selects `app_lite`. Starter: `sveltekit-business`. `site-plan.cmsChoice` is `none` (Supabase for app data) or `sanity` (hybrid marketing content). Plans which feature flags are on. Writes `content-model.json` with the table-level schema for Supabase + (if hybrid) Sanity document-level schema. | `cms-rr-al-unsupported-cms` for anything other than `none` or `sanity`. `fc-*` for feature combinations the archetype rejects. |
| `scaffold-site` | Copies `sveltekit-business/`. Writes marker. Applies brief to `site.json` / `site.fallback.json` + `tokens.css` + `package.json`. | — |
| `build-site` | Writes routes: `/`, `/about`, `/events` index + detail, `/listings` index + detail, `/contact` (form action), `/account` + `/account/signin` + `/auth/callback`, `/api/health`, `/api/stripe/webhook`, `/sitemap.xml`. Wires the inquiry form action. Respects feature flags. | — |
| `add-cms` | Runs Supabase migration check against `supabase/migrations/0001_initial.sql` (creates `events` / `listings` / `pages` / `inquiries` with RLS). Verifies RLS policies: anon SELECT on `events` + `pages`; anon SELECT on `listings` where `status <> 'archived'`; anon INSERT only on `inquiries`. Writes `notes/cms-supabase-setup.md`. If the brief says `payments: stripe`, also writes webhook + Checkout session scaffolding. | `workflowStatus.cms = "needs-credentials"` when Supabase URL/anon key unset. `qa-sec-rls` blocks later if a required policy is missing. |
| `qa-site` | Mechanical + Claude review. Extra checks: every table has RLS; no `sk_live_` / `sk_test_` / service-role JWT anywhere in the repo (outside `.env.example`); CSP extends to `*.supabase.co`, `api.stripe.com`, `js.stripe.com`, `checkout.stripe.com`; auth-gated routes redirect (not 500) when unauthenticated. | `qa-secret-exposed` as `critical` — always blocks. `qa-sec-rls` as `critical` when a required policy is missing. |
| `deploy-preview` | Writes host config with CSP extended for Supabase + Stripe endpoints. `.env.preview.example` lists `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only — never `PUBLIC_`), feature flags, and Stripe keys (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) as comments only. | `rr-deploy-qa-fail`. `rr-deploy-missing-rls` when RLS was reported as missing and `cms` status is not `complete`. |
| `publish-site` | Same confirmation contract. If Stripe is on, the publish runbook includes the webhook-endpoint registration step. | `rr-publish-cms-missing-creds`, `rr-publish-stale-preview`, `rr-publish-host-swap`. |

### Adapters — what "Supabase by default, swap freely" means

```
src/lib/server/adapters/
├── index.ts            ← resolveAdapters(event) factory
├── data.ts             ← DataAdapter interface + SupabaseDataAdapter + MemoryDataAdapter
├── auth.ts             ← AuthAdapter interface + SupabaseAuthAdapter + NoopAuthAdapter
├── storage.ts          ← StorageAdapter interface + SupabaseStorageAdapter + NoopStorageAdapter
└── payments.ts         ← PaymentsAdapter interface + StripePaymentsAdapter + noopPayments
```

`hooks.server.ts` attaches a per-request bundle to `event.locals.adapters`. Every route uses `event.locals.adapters.data.listEvents(...)` rather than `supabase.from('events').select(...)`. Swapping Supabase for another database is one file change.

### Inquiry pipeline — why this is non-trivial

Every form submission goes through:

1. HTML-level honeypot (`company_website_do_not_fill`) — bot traps catch.
2. Minimum fill time (`MIN_FILL_TIME_MS = 1800`) — too-fast submits drop.
3. zod parsing on the form action — typed payload only.
4. SHA-256-hashed client IP attached for coarse rate-analysis — no raw IPs stored.
5. Dispatched to `DataAdapter.createInquiry()` — Supabase write when configured, in-memory append otherwise.
6. `InquiryResult` returned to the client — JSON if `Accept: application/json`, SvelteKit `fail()` otherwise so the form works without JS.

QA checks every one of these steps is wired in every form on the site.

### Stripe as an extension point

The starter ships Stripe as an **optional dependency** so builds succeed even without it installed. Turning on `PUBLIC_FEATURE_PAYMENTS=true` + binding `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` activates:

- `/api/stripe/webhook` (signature-verified via `webhooks.constructEvent`).
- Checkout session creation through `PaymentsAdapter.createCheckoutSession()`.
- Success + cancel routes under `/account/orders` (when auth is also on).

`publish-site` requires the webhook endpoint to be registered in the Stripe dashboard before it will issue the confirmation gate.

### Signal that you picked the wrong branch

Much rarer going the other way. If you end up with an `app_lite` project that has:

- No persisted data beyond a marketing brochure → consider downgrading to `editable_brochure`.
- No auth, no payments, no feed-driven listings, ≤25 hand-edited pages → consider downgrading to `brochure`.

Downgrading is a re-plan: `/website-factory:run sites/<slug>/site-brief.json --from=plan-site`.

## Cross-branch concerns

### Hosting

Every archetype supports the same three hosts: Vercel (default), Netlify, Cloudflare Pages. The starter ships both `vercel.json` and `public/_headers` (Netlify / CF) so switching hosts is a deploy-time decision, not a build-time one.

See the deploy-preview setup docs per host:

- [`../skills/deploy-preview/vercel-setup.md`](../skills/deploy-preview/vercel-setup.md)
- [`../skills/deploy-preview/netlify-setup.md`](../skills/deploy-preview/netlify-setup.md)
- [`../skills/deploy-preview/cloudflare-setup.md`](../skills/deploy-preview/cloudflare-setup.md)

### Design tokens

All three starters honor the same `design-tokens.json` contract:

- `--color-primary`, `--color-secondary`, `--color-accent`, `--color-background`, `--color-text`, `--color-ink` — plus `missingColorAnchors[]` when the brief didn't supply all five.
- Typography scale: `tight` / `comfortable` / `spacious`, heading/body/mono stacks.
- Motion levels: `none` / `subtle` / `moderate` / `expressive`, with an unconditional `prefers-reduced-motion: reduce` override.

`design-system-architect` is the agent that fills in the gaps — see [`agents.md`](agents.md).

### QA report

Same `qa-report.json` schema across archetypes (see [`../skills/qa-standards/SKILL.md`](../skills/qa-standards/SKILL.md)). What differs is the rule set that fires:

- `qa-sec-sanity-token-scope` only fires on `editable_brochure`.
- `qa-sec-rls` only fires on `app_lite`.
- `qa-a11y-*`, `qa-content-*`, `qa-seo-*`, `qa-cta-*` fire on every archetype.

### Deploy-preview refusals

Universal:

- `rr-deploy-qa-fail` — QA status is `fail`. Resolve findings first.
- `rr-deploy-missing-host` — no `plan.hostingPlan.platform` and no `brief.hostingPlatform`.

Archetype-specific:

- `rr-deploy-sanity-offline-required` (editable_brochure) — the offline fallback still 404s on required pages.
- `rr-deploy-missing-rls` (app_lite) — a required RLS policy wasn't reported by `add-cms`.

## Related

- [`architecture.md`](architecture.md) — the design principles + knowledge layer.
- [`usage.md`](usage.md) — phase-by-phase happy path for operators.
- [`agents.md`](agents.md) — per-agent triggers and delegation paths.
- [`site-brief.md`](site-brief.md) — field reference for the intake.
- [`../config/archetypes.json`](../config/archetypes.json) — the authoritative per-archetype table.
- [`../config/feature-matrix.json`](../config/feature-matrix.json) — which features each archetype supports.
- [`../config/stack-policies.json`](../config/stack-policies.json) — allowed/forbidden libraries per archetype.

## Examples

- [`../examples/workflows/music-venue.md`](../examples/workflows/music-venue.md) — `editable_brochure` walkthrough.
- [`../examples/workflows/realtor.md`](../examples/workflows/realtor.md) — `app_lite` walkthrough.
