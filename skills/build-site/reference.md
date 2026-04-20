# build-site — per-starter build map

Deep reference for the three shipped starters. Always cross-check against the starter's own `starter.json#customizationContract`; this page summarizes but the manifest is the source of truth.

## astro-brochure

**Archetype:** `brochure`. **Stack:** Astro 6 + TypeScript + Tailwind v4. **Hosting default:** Vercel.

### Routing

- File-based via `src/pages/`.
- Home: `src/pages/index.astro`.
- Other pages: prefer `src/pages/<slug>.astro` that imports from `src/content/pages/<slug>.mdx` so the section list is data-driven. When a page is purely static, MDX in `src/content/pages/` is acceptable on its own — Astro's content collections render it.
- Dynamic routes (`/services/[slug]`, `/gallery/[slug]`) live under `src/pages/<parent>/[slug].astro` and read the matching content collection.

### Site profile

- `src/content/site.json` — single JSON document; keys:
  - `business`, `contact`, `nav.primary[]`, `nav.legal[]`, `footer.columns[]`, `primaryCTA`, `seo.defaults`, `motionLevel`, `theme.designStyle`.
- No `site.fallback.json` for this starter — offline mode is the default because there is no CMS.

### Section components

Under `src/components/sections/`:

| Section type | Component |
| --- | --- |
| `hero` | `HeroBanner.astro` |
| `intro` | `Intro.astro` |
| `features` | `FeatureGrid.astro` |
| `services` | `ServicesList.astro` (reads `src/content/services/*.mdx`) |
| `testimonials` | `TestimonialStrip.astro` |
| `gallery` | `Gallery.astro` (reads `src/content/gallery/*`) |
| `faq` | `FAQAccordion.astro` (reads `src/content/faqs/default-faqs.json`) |
| `cta` | `PrimaryCTA.astro` |
| `form` | `ContactForm.astro` (wires to `PUBLIC_CONTACT_ENDPOINT`) |
| `map` | `MapEmbed.astro` |
| `press` | `PressKit.astro` |

Never create a brand-new section component — pick the nearest match and emit a todo if nothing fits.

### Design tokens

`src/styles/tokens.css`. CSS custom properties on `:root`. The starter's Tailwind theme reads these via `@theme` directives. Keep variable names stable — Tailwind compiles them into class names at build time.

### Content files

- Pages → `src/content/pages/<slug>.mdx` with frontmatter `{ title, description, sections[] }`.
- Services → `src/content/services/<slug>.mdx` with `{ title, summary, ... }`.
- FAQs → `src/content/faqs/default-faqs.json` (array of `{ question, answer }`).
- Gallery → `src/content/gallery/<name>.{jpg,webp,avif}` + `src/content/gallery/manifest.json`.

### Legal pages

`src/content/pages/privacy.mdx` and `src/content/pages/terms.mdx`. MDX only — no JSX component library beyond the default renderer.

### Features to skip on this archetype

Never wire: `events-calendar`, `booking`, `ticketing`, `listings`, `search`, `members-login`, `e-commerce`, `donations`. Disallowed in [`../../config/archetypes.json#archetypes.brochure.disallowedFeatures`](../../config/archetypes.json). Surface a refusal in `build-status.md` when the brief requests one of these.

---

## astro-sanity

**Archetype:** `editable_brochure`. **Stack:** Astro 6 + TypeScript + Tailwind v4 + Sanity v5. **Hosting default:** Vercel.

### Routing

Mirrors astro-brochure. Same `src/pages/` + `src/content/pages/` structure for offline mode.

**Offline mode** (default for fresh scaffolds): `PUBLIC_SANITY_PROJECT_ID` is blank → content renders from `src/content/site.fallback.json` + local MDX pages.

**Online mode** (after `/website-factory:add-cms` wires Sanity): routes fetch via GROQ from Sanity. The starter's `src/lib/sanity.ts` picks between online/offline based on the env var.

build-site focuses on **offline mode** — fill `site.fallback.json` + legal MDX so the site renders without Sanity credentials. add-cms wires the Sanity path.

### Site profile

`src/content/site.fallback.json`. Same shape as astro-brochure's `site.json`. Keep the `$offlineMode` note at the top so the reader knows this file is not authoritative when Sanity is wired.

### Sanity touchpoints to **not** edit here

- `sanity/schemas/*.ts` — schema files. add-cms modifies these.
- `sanity/sanity.config.ts` — studio config. add-cms customizes.
- `src/lib/sanity.ts` — the client factory. Stable; do not edit.

### Content files

Offline mode MDX pages still live at `src/content/pages/`, `src/content/services/`, etc. Legal always offline. Everything else will eventually move to Sanity documents — build-site leaves the MDX in place as a fallback.

### Features extended

This archetype allows the brochure set plus: `events-calendar`, `search`, `listings`, `ticketing` (with caveat). The starter does not ship auth or payments — refuse `members-login`, `e-commerce`, `donations` per [`../../config/archetypes.json`](../../config/archetypes.json).

---

## sveltekit-business

**Archetype:** `app_lite`. **Stack:** SvelteKit 2 + TypeScript + Tailwind v4 + Supabase + optional Stripe. **Hosting default:** Vercel.

### Routing

- File-based via `src/routes/`.
- Home: `src/routes/+page.svelte`.
- Other pages: `src/routes/<slug>/+page.svelte`. Data fetches in `+page.server.ts` when the page needs server-side data (e.g. listing feed).
- Dynamic routes: `src/routes/events/[slug]/+page.svelte`, `src/routes/listings/[slug]/+page.svelte`.
- API endpoints: `src/routes/api/*/+server.ts`.
- Sitemap generator: `src/routes/sitemap.xml/+server.ts` — build-site feeds it the final route list indirectly via `src/lib/content/site.fallback.json#nav.primary`.

### Site profile

`src/lib/content/site.fallback.json`. Same shape as the Astro starters. Also:

- `src/lib/features.ts` — named exports like `export const FEATURE_EVENTS = import.meta.env.PUBLIC_FEATURE_EVENTS === 'true';`. Mirrors `plan.featureFlags`.
- `.env.example` — PUBLIC_FEATURE_* block. build-site uncomments/annotates; it never commits a `.env` file.
- `src/lib/styles/tokens.css` — design tokens.

### Section components

Under `src/lib/components/sections/`:

| Section type | Component |
| --- | --- |
| `hero` | `Hero.svelte` |
| `intro` | `Intro.svelte` |
| `features` | `FeatureGrid.svelte` |
| `testimonials` | `TestimonialStrip.svelte` |
| `events` | `EventsList.svelte` (reads from data adapter) |
| `listings` | `ListingsList.svelte` (reads from data adapter) |
| `gallery` | `Gallery.svelte` |
| `faq` | `FAQAccordion.svelte` |
| `cta` | `PrimaryCTA.svelte` |
| `form` | `InquiryForm.svelte` (wires to the inquiries endpoint) |
| `map` | `MapEmbed.svelte` |
| `press` | `PressKit.svelte` |

### Data adapters (do not edit here)

- `src/lib/server/adapters/*` — the DataAdapter / AuthAdapter / PaymentsAdapter interface + the factory. Stable; modified by add-cms when Supabase credentials are wired.
- `src/lib/server/data/supabase/*` — Supabase repository. Stable here; modified by add-cms.
- `src/lib/server/data/memory/*` — memory repository for offline mode. `seed.ts` is **owned by build-site** — fill it with the content from `content-seed.json` so `pnpm dev` renders real pages without credentials.
- `src/lib/server/payments/stripe/*` — Stripe wiring. add-cms (when `e-commerce`/`donations` is enabled). Refuse to touch from build-site.

### Legal pages

`src/routes/legal/privacy/+page.svelte` and `src/routes/legal/terms/+page.svelte`. Use plain Svelte; the starter has a `<LegalPage>` wrapper component to centralize the `last-updated` banner.

### Features extended

Allows the full feature set except `multi-language` (refuse with caveat). When the brief requires a feature, set the matching PUBLIC_FEATURE_* to `true` in `.env.example` (annotated) and `src/lib/features.ts`. Do not enable features the brief did not request — they stay off to reduce attack surface.

### Environment variables

| Name | Owner | Who sets |
| --- | --- | --- |
| `PUBLIC_SITE_URL` | plan | deploy-preview |
| `PUBLIC_FEATURE_*` | build-site | build-site annotates `.env.example` |
| `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` | add-cms | add-cms + user |
| `SUPABASE_SERVICE_ROLE_KEY` | add-cms | user (never committed) |
| `PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | add-cms | user (never committed) |
| `RESEND_API_KEY`, `INQUIRY_NOTIFY_TO` | deploy-preview (optional) | user |

build-site only touches the PUBLIC_FEATURE_* group. Everything else is later.

---

## Token inventory (global)

Search-and-replace targets across every starter. build-site must resolve every token the brief can answer; the rest stay and become todos.

| Token | Typical source |
| --- | --- |
| `[REPLACE_WITH_BUSINESS_NAME]` | `brief.businessName` |
| `[REPLACE_WITH_LEGAL_NAME]` | `brief.legalName` or `brief.businessName` |
| `[REPLACE_WITH_TAGLINE]` | derived from `brief.websiteGoal` |
| `[REPLACE_WITH_CITY]` / `[REPLACE_WITH_REGION]` | `brief.serviceArea.regions[0]` parsed |
| `[REPLACE_WITH_EMAIL]` / `[REPLACE_WITH_PHONE]` | brief contact values |
| `[REPLACE_WITH_STREET]` / `[REPLACE_WITH_POSTAL]` | brief address |
| `[REPLACE_WITH_SITE_URL]` | deploy-preview |
| `[REPLACE_WITH_JURISDICTION]` | brief legal jurisdiction (todo if absent) |
| `[REPLACE_WITH_FOUNDING_YEAR]` | brief `foundingYear` |
| `[REPLACE_WITH_AUDIENCE]` | `brief.targetAudience` first phrase |
| `[REPLACE_WITH_OUTCOME]` | `brief.websiteGoal` first clause |
| `[REPLACE_WITH_SERVICE_AREA]` | `brief.serviceArea.regions.join(', ')` |
| `[REPLACE_WITH_VENUE_NAME]` / `[REPLACE_WITH_VENUE_ADDRESS]` | brief venue fields (sveltekit-business) |
| `[REPLACE_WITH_SERVICE_LOCATION]` | brief location (sveltekit-business) |
| `[REPLACE_WITH_TESTIMONIAL_*]` | never fabricate; stays as a todo |

When resolving, never write `undefined` or `null` — either the token or a brief-derived value. The smoke-check fails any unparseable JSON.

## Section ordering heuristics

When neither `plan.sectionMap` nor `content-seed.json` specifies an order, use these defaults by page kind:

- **Home** — `hero`, `intro`, `features`, `services` (if applicable), `testimonials`, `cta`.
- **About** — `hero` (smaller), `story`, `team` (if brief mentions team), `values`, `cta`.
- **Services / Work** — `hero`, `services`, `gallery` (if visual-heavy), `testimonials`, `cta`.
- **Contact** — `hero`, `form`, `map` (if `serviceArea.scope` is local/regional), `contact-details`.
- **Legal** — plain `<main>` content; no hero.

Stable `id` per section makes anchor links from nav and from any `primaryCTA.target = "#hero"` keep working.
