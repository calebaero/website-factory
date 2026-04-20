# `sveltekit-business` starter

Adapter-based business app — the reference implementation of the **app_lite** archetype in `website-factory`.

**Stack:** SvelteKit 2 · Svelte 5 (runes) · TypeScript · Tailwind v4 · Supabase (SSR) · Stripe (opt-in) · zod.

This starter is the right choice when a site needs **real data and light application behavior**: upcoming events, a catalog of listings (services, real estate, inventory), contact/inquiry capture, and optional auth-gated account pages. It avoids the complexity of a full SaaS app while going well past what a static brochure can do.

The directory is copied into a client workspace by the plugin's `scaffold-site` skill, then customized deterministically from `site-brief.json` and `site-plan.json`. It also runs standalone if copied out of the plugin repo — there is no runtime dependency on plugin code.

---

## Quickstart (standalone, offline mode)

```bash
pnpm install
pnpm dev       # http://localhost:5173
pnpm build
pnpm preview
```

Out of the box **no credentials are required**. The `PUBLIC_SUPABASE_URL` in `.env.example` is blank, which triggers the in-memory `MemoryDataAdapter` — events, listings, and the About page render from `src/lib/server/data/memory/seed.ts`. The contact form validates and logs inquiries to the server console. `/account` and `/api/stripe/webhook` return 404 unless their feature flags + credentials are set.

Requirements:
- **Node.js ≥ 22.12** (see `.nvmrc`).
- **pnpm ≥ 9** (see `.npmrc`).

Health check: `curl http://localhost:5173/api/health` reports which adapters are active.

---

## What ships out of the box

| Capability | Where |
| --- | --- |
| Shared layout with sticky header, mobile menu, footer | `src/routes/+layout.svelte` + `src/lib/components/SiteHeader.svelte`, `SiteFooter.svelte` |
| Home, About, Events (list + detail), Listings (list + detail), Contact, Account + Sign in, 404/500 | `src/routes/**` |
| Four adapter interfaces (`data`, `auth`, `storage`, `payments`) with Supabase + Stripe + Memory + Noop implementations | `src/lib/server/adapters/` |
| Per-request adapter factory wired into `locals` by `hooks.server.ts` | `src/hooks.server.ts` + `src/lib/server/adapters/index.ts` |
| Feature flags (`events`, `listings`, `inquiries`, `auth`, `payments`) that gate routes + nav + adapter wiring | `src/lib/features.ts` |
| Offline fallback: seed events, listings, and an About page so the starter runs without a backend | `src/lib/server/data/memory/seed.ts` + `src/lib/content/site.fallback.json` |
| Domain models (Event, Listing, Page, Inquiry) as TypeScript + zod | `src/lib/domain/models.ts` |
| Progressive-enhancement contact form (honeypot + min-fill-time + JS upgrade to JSON) | `src/lib/components/InquiryForm.svelte` + `src/lib/forms.ts` |
| Inquiry form action with zod parsing, IP hashing, and structured error reasons | `src/routes/contact/+page.server.ts` |
| SEO helper (title/description clamping, canonical, OG, Twitter) | `src/lib/seo.ts` + `src/lib/components/Seo.svelte` |
| Structured data (Organization/LocalBusiness, BreadcrumbList, Event, Product, FAQPage) | `src/lib/structured-data.ts` + `src/lib/components/JsonLd.svelte` |
| Motion levels (`none` / `subtle` / `moderate` / `expressive`) + `prefers-reduced-motion` | `src/lib/styles/tokens.css` + `src/lib/motion.ts` |
| Design tokens + Tailwind v4 theme | `src/lib/styles/tokens.css` + `src/app.css` |
| Supabase SQL migration with RLS policies for every domain table | `supabase/migrations/0001_initial.sql` |
| Dynamic sitemap built from live adapter data | `src/routes/sitemap.xml/+server.ts` |
| CSP + security headers for Vercel / Netlify / Cloudflare | `vercel.json` + `static/_headers` |

---

## Feature flags

Flags are read from `$env/dynamic/public` each request, so flipping one in `.env.local` takes effect on reload. A flag that is **off**:
- hides the matching link from nav + footer (via `featureNavFilter`),
- causes the module's routes to return 404 (via `throw error(404)` in each `+page.server.ts`),
- skips adapter wiring where relevant (no Stripe import, no auth cookies).

| Env var | Default | Gates |
| --- | --- | --- |
| `PUBLIC_FEATURE_EVENTS` | `true` | `/events`, `/events/[slug]`, home "Upcoming" section, sitemap entries |
| `PUBLIC_FEATURE_LISTINGS` | `true` | `/listings`, `/listings/[slug]`, home "Featured" section |
| `PUBLIC_FEATURE_INQUIRIES` | `true` | `/contact`, inline inquiry forms on event + listing detail |
| `PUBLIC_FEATURE_AUTH` | `false` | `/account`, `/account/signin`, `/auth/callback`, `SupabaseAuthAdapter` |
| `PUBLIC_FEATURE_PAYMENTS` | `false` | `/api/stripe/webhook`, Stripe adapter wiring |

Add a new flag by (1) extending `FeatureFlags` in `src/lib/features.ts`, (2) adding a `parseFlag` line to `resolveFeatures()`, (3) honoring it in routes / layouts / adapters, (4) documenting it in `starter.json#features` and this README.

---

## Adapters

Every external dependency lives behind an adapter so routes stay portable. Each adapter has a configured implementation and a no-op fallback; the factory in `src/lib/server/adapters/index.ts` picks based on env + feature flags.

| Adapter | Interface | Default implementation | Fallback |
| --- | --- | --- | --- |
| Data | `$adapters/data` | `SupabaseDataAdapter` (Postgres via @supabase/ssr) | `MemoryDataAdapter` (seed data) |
| Auth | `$adapters/auth` | `SupabaseAuthAdapter` (OTP / magic link) | `NoopAuthAdapter` |
| Storage | `$adapters/storage` | `SupabaseStorageAdapter` (Storage API) | `NoopStorageAdapter` |
| Payments | `$adapters/payments` | Stripe Checkout + webhook verification (opt-dep) | `noopPayments` |

Swapping a provider means replacing the implementation file and nothing else. Route code only depends on the interface.

---

## Environment variables

`.env.example` is the canonical list. Copy to `.env.local` for dev.

**Public** (exposed to the browser — prefix `PUBLIC_`):

- `PUBLIC_SITE_URL` — canonical production URL.
- `PUBLIC_FEATURE_EVENTS` / `PUBLIC_FEATURE_LISTINGS` / `PUBLIC_FEATURE_INQUIRIES` / `PUBLIC_FEATURE_AUTH` / `PUBLIC_FEATURE_PAYMENTS` — feature flags (see above).
- `PUBLIC_SUPABASE_URL` — blank = offline mode. Set to switch to the Supabase data adapter.
- `PUBLIC_SUPABASE_ANON_KEY` — public anon key; required whenever `PUBLIC_SUPABASE_URL` is set.
- `PUBLIC_STRIPE_PUBLISHABLE_KEY` — only needed if you render Stripe Elements client-side.
- `PUBLIC_MOTION_LEVEL` — optional override for the shell (`none` / `subtle` / `moderate` / `expressive`).
- `PUBLIC_ANALYTICS_SRC`, `PUBLIC_ANALYTICS_SITE_ID` — privacy-first analytics.

**Server-only** (never shipped to the client):

- `SUPABASE_SERVICE_ROLE_KEY` — for seed scripts + admin tasks. Never expose.
- `STRIPE_SECRET_KEY` — required when `PUBLIC_FEATURE_PAYMENTS=true`.
- `STRIPE_WEBHOOK_SECRET` — the `whsec_…` for `/api/stripe/webhook`.
- `RESEND_API_KEY`, `INQUIRY_NOTIFY_TO` — optional transactional email for inquiry alerts.

The repo's `.gitignore` excludes every `.env*` pattern. Do not commit real credentials.

---

## Database

The Supabase schema lives at `supabase/migrations/0001_initial.sql`. Apply with:

```bash
pnpm db:push                 # requires supabase CLI + linked project
# or paste into the SQL editor in the Supabase dashboard
```

Generate types after changes:

```bash
pnpm db:types > src/lib/database.types.ts
```

RLS summary:
- `events`, `pages` — anon SELECT; authenticated users can mutate.
- `listings` — anon SELECT where `status <> 'archived'`; auth mutate.
- `inquiries` — anon INSERT only (contact form). Reads require auth.

---

## Customization contract

The `scaffold-site` skill customizes this starter by writing to a small set of well-known files. The same files are the right ones for a human to touch.

| What | Where |
| --- | --- |
| Business identity (name, tagline, contact, social, nav, CTAs, SEO defaults, motion level, feature hints) | `src/lib/content/site.fallback.json` |
| Brand colors, type, radii, shadows, motion durations | `src/lib/styles/tokens.css` |
| Seed events / listings / pages (offline mode) | `src/lib/server/data/memory/seed.ts` |
| Tailwind theme mapping | `src/app.css#@theme` |
| Route additions (new pages, new modules) | `src/routes/` |
| Domain extensions (new fields on Event / Listing / etc) | `src/lib/domain/models.ts` + SQL migration + Supabase mapper |
| Feature flags | `src/lib/features.ts` + `.env.local` |
| Legal pages | `src/routes/legal/privacy/+page.svelte`, `src/routes/legal/terms/+page.svelte` |

Placeholder tokens (replaced by the scaffold step):

```
[REPLACE_WITH_BUSINESS_NAME]    [REPLACE_WITH_FOUNDING_YEAR]
[REPLACE_WITH_LEGAL_NAME]       [REPLACE_WITH_AUDIENCE]
[REPLACE_WITH_TAGLINE]          [REPLACE_WITH_OUTCOME]
[REPLACE_WITH_CITY]             [REPLACE_WITH_SERVICE_AREA]
[REPLACE_WITH_REGION]           [REPLACE_WITH_VENUE_NAME]
[REPLACE_WITH_EMAIL]            [REPLACE_WITH_VENUE_ADDRESS]
[REPLACE_WITH_PHONE]            [REPLACE_WITH_SERVICE_LOCATION]
[REPLACE_WITH_STREET]
[REPLACE_WITH_POSTAL]
```

---

## Brief / plan fields consumed

See `starter.json#briefFields` for the authoritative list. The two that most shape this starter:

- **`site-brief.desiredFeatures`** → determines which feature flags land in `.env.local`.
- **`site-plan.content.{events,listings,pages}`** → populates `src/lib/server/data/memory/seed.ts` so the offline preview has brand-appropriate content before the Supabase project is ready.

Other inputs follow the same pattern as the `astro-brochure` starter: `business.*` → site profile, `designTokens` → `tokens.css`, `motionLevel` → site profile, `nav.*` → site profile.

---

## Deploying

Default adapter: `@sveltejs/adapter-auto`. It picks up Vercel, Netlify, or Cloudflare Pages from the host env. For fine-grained control:

- **Vercel** (edge-ready): swap to `@sveltejs/adapter-vercel` (already an optional dep).
- **Netlify / Cloudflare Pages**: keep `adapter-auto` — it detects and configures.
- **Node / self-hosted**: `pnpm add -D @sveltejs/adapter-node` and update `svelte.config.js`.

Server routes (form actions, webhook, sitemap) require a server runtime. Purely static hosting is not supported for this starter — use `astro-brochure` or `astro-sanity` for that.

---

## What this starter does **not** ship

Deliberate omissions, to keep scope tight:

- **Real rich-text / markdown rendering.** `PageBlocks.svelte` handles trivial prose; wire in `markdown-it` or similar if the brief needs real long-form content.
- **A CMS studio.** Content edits go through the Supabase dashboard (or a yet-to-be-built admin UI). Pair with `astro-sanity` if the client wants WYSIWYG.
- **i18n.** The archetype targets single-locale sites.
- **Real-time features.** Supabase's realtime channels are available via the request-scoped client, but no routes subscribe today.

Add any of these deliberately when the brief calls for them.
