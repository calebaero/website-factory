# `astro-sanity` starter

CMS-driven small-business website starter — the reference implementation of the **editable_brochure** archetype in `website-factory`.

**Stack:** Astro v6 · TypeScript · Tailwind v4 (public site) · Sanity v5 studio (content) · static builds.

This directory is copied into a client workspace by the plugin's `scaffold-site` skill, then customized deterministically from `site-brief.json` and `site-plan.json`. Like `astro-brochure`, it is **also** intended to run standalone if copied out of the plugin repo — no runtime dependency on plugin code.

The defining difference from `astro-brochure`: everything a non-technical owner should be able to edit — copy, services, hero, testimonials, FAQs, blog posts, team, gallery — lives in Sanity. The Astro site is a pre-rendered consumer of Sanity's GROQ API. Legal pages (`privacy.mdx`, `terms.mdx`) stay in the repo because they require developer review.

---

## Quickstart

### Zero-credentials mode (default on a fresh checkout)

```bash
pnpm install
pnpm dev       # http://localhost:4321
pnpm build     # ./dist
```

With `PUBLIC_SANITY_PROJECT_ID` blank, the site runs entirely from `src/content/site.fallback.json` and the MDX legal pages. Every page renders, every build is green, and the `/studio` route is not mounted. This is intentional — the starter must build in CI before the Sanity project exists.

### With a real Sanity project

```bash
# 1. Copy .env.example → .env.local and fill in PUBLIC_SANITY_PROJECT_ID.
cp .env.example .env.local

# 2. Create the Sanity project + deploy the schema.
pnpm --filter ./sanity exec sanity init --bare         # first time, picks project ID
pnpm studio:dev                                         # http://localhost:3333

# 3. Run the site against your dataset.
pnpm dev
```

Requirements:
- **Node.js ≥ 22.12** (see `.nvmrc`).
- **pnpm ≥ 9** (see `.npmrc` — `engine-strict=true`).

---

## Two packages, one repo

```
astro-sanity/
├── (this package)        — Astro public site
└── sanity/               — Sanity v5 studio (isolated workspace)
```

`pnpm-workspace` is implicit via the root `workspaces` field: the studio has its own `package.json`, its own deps (React 19 + Sanity 5 + styled-components), and its own scripts. This keeps studio runtime deps out of the public bundle — the Astro site has no React hydration.

Studio scripts exposed at the root level:

| Script | What it does |
| --- | --- |
| `pnpm studio:dev` | Run the studio at `localhost:3333` against your dataset. |
| `pnpm studio:build` | Build the studio's static bundle (for hosted or embedded deploys). |
| `pnpm studio:deploy` | Deploy to `<project>.sanity.studio` (free hosted). |
| `pnpm studio:typegen` | Regenerate TypeScript types from the schema. |

`@sanity/astro` also mounts the studio at `/studio` on the public site — see `astro.config.mjs`. If you prefer the hosted studio only, delete the sanity integration from the astro config and set `PUBLIC_SANITY_STUDIO_BASE_PATH=` to an unused path.

---

## What ships out of the box

| Capability | Where |
| --- | --- |
| Shared layout with sticky header, mobile menu, footer | `src/layouts/BaseLayout.astro` + `src/components/Header.astro`, `Footer.astro`, `SiteNav.astro` |
| Home, About, Services (index + `[slug]`), Contact, FAQ, Gallery, Team, Blog (index + `[slug]`), Privacy, Terms, 404, catch-all `[slug]` | `src/pages/**` |
| Sanity GROQ client with draft-preview support | `src/lib/sanity.ts` |
| Responsive Sanity images with `srcset` + LQIP | `src/lib/images.ts` + `src/components/SanityImage.astro` |
| Portable Text → HTML with custom serializers (headings, lists, links, images, code, blockquotes) | `src/lib/portable-text.ts` + `src/components/PortableText.astro` |
| Sanity schemas for site settings, pages, hero, services, testimonials, FAQs, team, blog posts, gallery, authors | `sanity/schemas/**` |
| Singleton enforcement for `siteSettings` + `homePage` (structure + action filter) | `sanity/structure.ts`, `sanity/sanity.config.ts` |
| Design tokens (colors, type, radii, shadow, spacing, motion) | `src/styles/tokens.css` — CSS custom properties |
| Tailwind v4 theme wired to tokens | `src/styles/global.css` |
| SEO helper (title/description clamping, canonical, OG, Twitter; per-page overrides from Sanity) | `src/lib/seo.ts` + `src/components/SEO.astro` |
| Structured data (Organization/LocalBusiness, BreadcrumbList, FAQPage, Article) | `src/lib/structured-data.ts` |
| Motion levels: `none` / `subtle` / `moderate` / `expressive` + `prefers-reduced-motion` | `src/styles/tokens.css` + `src/lib/motion.ts` |
| Accessible contact form (honeypot + min-fill-time + progressive JS upgrade) | `src/components/ContactForm.astro` + `src/lib/forms.ts` |
| Blog RSS feed | `src/pages/rss.xml.ts` |
| Dynamic robots.txt (disallows `/studio`, `/admin`, `/_cms`, `/api`) | `src/pages/robots.txt.ts` |
| Sitemap.xml via `@astrojs/sitemap` | `astro.config.mjs` |
| CSP + security headers (Vercel + Netlify) | `vercel.json`, `public/_headers` |
| Offline fallback profile with `[REPLACE_WITH_*]` tokens | `src/content/site.fallback.json` |

No client-side router. Pages are pre-rendered from Sanity GROQ at build time, then served as static HTML. The only client JS is the mobile menu, the contact form enhancement, and (inside `/studio`) the studio SPA.

---

## Where the content lives

This is the part that differs most from `astro-brochure`. Every content decision falls into one of three buckets:

### 1. CMS — edited in Sanity (non-technical owner owns this)

| Document type | Route | What it controls |
| --- | --- | --- |
| `siteSettings` (singleton) | all | Brand name, contact info, address, hours, social links, nav, CTAs, SEO defaults, motion level, feature flags. |
| `homePage` (singleton) | `/` | Home hero + section blocks (feature grid, media/copy, CTA banner, quote, logos, rich text). |
| `page` | `/<slug>` | Flexible pages outside the reserved slug set — the catch-all route picks these up. |
| `service` | `/services/<slug>` | Service cards + detail pages, with hero, summary, portable-text body, price label, CTA. |
| `post` + `author` | `/blog/<slug>` | Blog posts with portable-text body, tags, published date, author card. |
| `teamMember` | `/team` | Team bios. |
| `testimonial` | home (featured) | Quotes; `featured: true` shows on home. |
| `faqItem` | `/faq` | Q&A pairs with portable-text answers → feeds FAQPage JSON-LD. |
| `galleryImage` | `/gallery` | Images with caption + alt + categorization. |

Editors never touch the repo. They publish in the studio; a webhook rebuilds the site.

### 2. Plugin-generated — written by `scaffold-site` at project creation

| What | Where | From |
| --- | --- | --- |
| Offline fallback profile | `src/content/site.fallback.json` | `site-brief.json` (brand, contact, nav, features) |
| Design tokens | `src/styles/tokens.css` | `site-plan.designTokens` via `skills/brand-system-rules` |
| Initial Sanity documents | uploaded via `sanity/` import | `site-plan` (services list, FAQ seed, home sections, nav) |
| `.env.local` | repo root | `PUBLIC_SITE_URL`, `PUBLIC_SANITY_PROJECT_ID`, etc. |
| Legal page bodies | `src/content/pages/privacy.mdx`, `terms.mdx` | `site-brief.legal` + boilerplate templates |
| `[REPLACE_WITH_*]` sentinels | across the above | All replaced before first commit. QA step fails if any survive. |

The scaffold step does **not** touch `sanity/schemas/**`, `src/components/**`, `src/pages/**`, or `src/lib/**`. Those are the starter's contract; changing them on a per-client basis is a forbidden form of customization (it breaks the upgrade path).

### 3. Developer-owned — code + legal copy

| What | Where | Why it's not in the CMS |
| --- | --- | --- |
| Legal pages (Privacy, Terms) | `src/content/pages/*.mdx` | Requires developer / legal review. Not suitable for ad-hoc editing. |
| Component library | `src/components/**` | Presentation logic. |
| Section block variants | `src/components/SectionBlock.astro` | Layout primitives. New variants are a code change. |
| Sanity schemas | `sanity/schemas/**` | Schema evolution is a migration, not a content edit. |
| GROQ queries | `src/lib/queries.ts` | Query changes are code. |
| SEO / structured-data / motion / forms helpers | `src/lib/**` | Cross-cutting code. |

---

## When credentials are absent — what the build skill should do

The `scaffold-site` and `build-site` skills must treat Sanity as optional in a very specific way:

1. **First `pnpm install` + `pnpm build`** must succeed with zero Sanity credentials. No build should ever fail because the CMS isn't wired yet.
2. **Offline mode trigger** — if `PUBLIC_SANITY_PROJECT_ID` is blank or absent, `getSanityClient()` returns `null`. Every data fetch funnels through `fetchFromSanity()` which returns `null` on both "not configured" and "query failed"; pages read that as "use the fallback."
3. **SiteProfile** — `getSite()` is awaited once at the top of `BaseLayout.astro`; it returns the merged Sanity settings when available, otherwise the shape in `src/content/site.fallback.json`. `site.source` is `'sanity' | 'fallback'`; downstream code doesn't branch on this — the shape is identical.
4. **Catch-all routes** — `[slug].astro`, `/services/[slug]`, `/blog/[slug]` all implement `getStaticPaths()` as `(pages ?? []).filter(…).map(…)`. An empty list produces zero dynamic routes; the route files exist but contribute nothing to `dist/`. This is deliberate — it prevents the build from failing when Sanity isn't configured.
5. **Studio mounting** — `astro.config.mjs` only registers `@sanity/astro` when a project ID is present. Without credentials, `/studio` does not exist.
6. **`scaffold-site`** should, in order:
   1. Write `src/content/site.fallback.json` with all owner-facing values filled in (brand, contact, nav, features). No `[REPLACE_WITH_*]` tokens should survive this step — the fallback is a real, usable profile.
   2. Write `src/styles/tokens.css` from the plan's design tokens.
   3. Write the legal MDX pages.
   4. Run `pnpm build` **without** credentials and verify exit 0.
   5. Only then, if the brief opts into CMS, run the Sanity provisioning step: `sanity init` → schema deploy → dataset seed from the plan.
7. **`build-site`** must never embed a project ID it didn't generate. Credentials live in the host's env, never in the repo. The `.env.local` written during scaffold is gitignored.

---

## `.env.example` walkthrough

```dotenv
PUBLIC_SITE_URL=https://example.com

PUBLIC_SANITY_PROJECT_ID=            # blank → offline fallback mode
PUBLIC_SANITY_DATASET=production
PUBLIC_SANITY_API_VERSION=2025-01-01
PUBLIC_SANITY_STUDIO_BASE_PATH=/studio

SANITY_API_READ_TOKEN=               # server-only; draft-preview only
SANITY_PREVIEW_SECRET=               # preview unlock secret

PUBLIC_CONTACT_ENDPOINT=             # Formspree / Getform / Netlify / self-hosted
PUBLIC_ANALYTICS_SRC=
PUBLIC_ANALYTICS_SITE_ID=
```

Guarantees:

- Every `PUBLIC_*` var is safe to inline into the client bundle. They are not secrets.
- `SANITY_API_READ_TOKEN` is the only secret and is **never** prefixed `PUBLIC_`. Setting it in production would expose drafts to every visitor.
- `PUBLIC_SANITY_PROJECT_ID` is deliberately blank by default — see "offline mode trigger" above.

---

## Replace-token inventory

Scaffold replaces every token below in `src/content/site.fallback.json` (and in any of the MDX legal pages that reference them). QA fails if any survive. Grep for them in CI:

```
[REPLACE_WITH_BUSINESS_NAME]
[REPLACE_WITH_LEGAL_NAME]
[REPLACE_WITH_TAGLINE]
[REPLACE_WITH_CITY]
[REPLACE_WITH_REGION]
[REPLACE_WITH_STREET]
[REPLACE_WITH_POSTAL]
[REPLACE_WITH_EMAIL]
[REPLACE_WITH_PHONE]
```

These are deliberately bracketed and all-caps so a regex in the `qa-run` skill can catch stragglers before launch.

---

## Motion levels

Set `motionLevel` in `siteSettings` (Sanity) or `src/content/site.fallback.json` to one of: `none` · `subtle` (default) · `moderate` · `expressive`.

How it works — same mechanism as `astro-brochure`:

1. `BaseLayout.astro` reads `effectiveMotionLevel(site)` and writes it to `<html data-motion="…">`.
2. `src/styles/tokens.css` uses the attribute selector to set `--motion-scale` (0 · 0.75 · 1 · 1.25).
3. Reusable components multiply durations by `var(--motion-scale)`.
4. `@media (prefers-reduced-motion: reduce)` clamps the scale to 0 — unconditional, applies to every level.

---

## SEO defaults

Every page renders:
- `<title>` clamped to ≤65 chars in the `{page} — {business}` format (home uses `{business}: {tagline}`).
- `<meta name="description">` clamped to ≤160 chars.
- `<link rel="canonical">` built from `Astro.site` and the request pathname.
- Open Graph + Twitter meta.
- `BreadcrumbList` JSON-LD on all non-home pages.
- `Organization` or `LocalBusiness` JSON-LD on the home page (auto-picked from `serviceArea.scope`).
- `FAQPage` JSON-LD on `/faq` (built by running portable-text answers through `portableTextToPlain`).
- `Article` JSON-LD on `/blog/<slug>` (hero image, author, publish date).

Per-page SEO overrides live in the Sanity `seoFields` object on each document (`seoTitle`, `seoDescription`, `ogImage`, `robots`, `canonicalOverride`). They flow into `BaseLayout` via the `seoOverrides` prop and take precedence over the formatter defaults.

See [`skills/content-seo-standards`](../../skills/content-seo-standards/SKILL.md) for the full rule set.

---

## Security posture

This starter ships the editable_brochure-archetype baseline from [`skills/security-baseline`](../../skills/security-baseline/SKILL.md):

- HTTPS (host-enforced) + `Strict-Transport-Security` with preload.
- `Content-Security-Policy` permitting Sanity's image CDN (`cdn.sanity.io`) and API endpoint (`*.api.sanity.io`) under `img-src` / `connect-src`. The studio bundle (`/studio`) extends `script-src` and `connect-src` to `*.sanity.io`. Everywhere else stays strict.
- `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`.
- `robots.txt` disallows `/studio`, `/admin`, `/_cms`, `/api`.
- No secrets in the client bundle — only `PUBLIC_*` vars are exposed; `SANITY_API_READ_TOKEN` is read server-side only.
- Contact form uses a hidden honeypot + minimum fill time.
- `.gitignore` covers `.env`, `.env.local`, `*.pem`, `*.key`, and `sanity/dist/`.

Headers are delivered via `vercel.json` (Vercel) and `public/_headers` (Netlify / Cloudflare Pages) — keep them in sync if you extend CSP for analytics, chat widgets, or a third-party form endpoint.

**Sanity CORS** — add your production origin to the project's CORS allow-list in `sanity.io/manage`. The embedded studio at `/studio` only works if its origin is allow-listed. Never add `*`.

---

## Project structure

```
astro-sanity/
├── astro.config.mjs        # Astro + Tailwind v4 vite + sitemap + mdx + @sanity/astro
├── package.json            # root — hosts Astro site + workspaces root
├── tsconfig.json
├── .env.example
├── .nvmrc                  # 22.12.0
├── vercel.json             # CSP + security headers
├── starter.json            # plugin manifest (scaffold reads this)
├── public/
│   ├── favicon.svg
│   ├── og-image.svg        # replace with 1200×630 PNG before launch
│   └── _headers            # CSP + security headers for Netlify / Cloudflare Pages
├── sanity/                 # Sanity v5 studio workspace
│   ├── package.json
│   ├── sanity.cli.ts
│   ├── sanity.config.ts    # structureTool + visionTool + singleton actions filter
│   ├── structure.ts        # custom desk structure (singletons on top)
│   └── schemas/
│       ├── index.ts
│       ├── documents/
│       │   ├── siteSettings.ts
│       │   ├── homePage.ts
│       │   ├── page.ts
│       │   ├── service.ts
│       │   ├── post.ts
│       │   ├── author.ts
│       │   ├── teamMember.ts
│       │   ├── testimonial.ts
│       │   ├── faqItem.ts
│       │   └── galleryImage.ts
│       └── objects/
│           ├── addressObject.ts
│           ├── ctaBlock.ts
│           ├── heroBlock.ts
│           ├── navLink.ts
│           ├── openingHours.ts
│           ├── richTextBlock.ts
│           ├── sectionBlock.ts
│           ├── seoFields.ts
│           └── socialLinks.ts
└── src/
    ├── content.config.ts   # Astro content collection for local legal pages only
    ├── content/
    │   ├── site.fallback.json   # offline profile (scaffold overwrites)
    │   └── pages/
    │       ├── privacy.mdx
    │       └── terms.mdx
    ├── lib/
    │   ├── sanity.ts            # GROQ client factory (returns null when unconfigured)
    │   ├── queries.ts           # GROQ queries + reusable projections
    │   ├── images.ts            # createImageUrlBuilder wrappers — imageUrl/srcSet/alt
    │   ├── portable-text.ts     # renderPortableText + portableTextToPlain
    │   ├── site.ts              # getSite() — merges Sanity over fallback, cached
    │   ├── seo.ts               # title/description clamping + seoOverrides merge
    │   ├── structured-data.ts   # Organization / LocalBusiness / Breadcrumb / FAQ / Article
    │   ├── motion.ts            # motion-level lookup
    │   └── forms.ts             # contact-form anti-spam helpers
    ├── styles/
    │   ├── tokens.css           # design tokens (scaffold overwrites)
    │   └── global.css           # @import "tailwindcss" + @theme + base + prose-page
    ├── layouts/
    │   └── BaseLayout.astro     # awaits getSite() once; passes profile down
    ├── components/
    │   ├── SEO.astro
    │   ├── Header.astro
    │   ├── Footer.astro
    │   ├── SiteNav.astro
    │   ├── PageHeader.astro     # owns the page <h1>
    │   ├── SectionHeading.astro
    │   ├── Hero.astro
    │   ├── CTAButton.astro
    │   ├── ServiceCard.astro
    │   ├── SanityImage.astro    # responsive img + srcset + fallback placeholder
    │   ├── PortableText.astro
    │   ├── SectionBlock.astro   # dispatcher for featureGrid/ctaBanner/quote/logos/mediaCopy/richText
    │   ├── Breadcrumb.astro
    │   ├── FAQ.astro
    │   ├── Gallery.astro
    │   ├── TeamGrid.astro
    │   ├── TeamMemberCard.astro
    │   ├── PostCard.astro
    │   ├── Testimonials.astro
    │   └── ContactForm.astro
    └── pages/
        ├── index.astro
        ├── about.astro
        ├── services/
        │   ├── index.astro
        │   └── [slug].astro
        ├── blog/
        │   ├── index.astro
        │   └── [slug].astro
        ├── team.astro
        ├── gallery.astro
        ├── faq.astro
        ├── contact.astro
        ├── privacy.astro
        ├── terms.astro
        ├── [slug].astro              # catch-all for flexible CMS pages
        ├── 404.astro
        ├── robots.txt.ts
        └── rss.xml.ts
```

---

## Adding a new page (flexible CMS page)

1. In the studio, create a new `page` document. Give it a slug that doesn't collide with a reserved route (`about`, `contact`, `services`, `faq`, `gallery`, `team`, `blog`, `privacy`, `terms`).
2. Populate the hero, body, and/or sections.
3. Trigger a rebuild. The catch-all `[slug].astro` picks up the new entry automatically.
4. Add a nav link in `siteSettings.nav.primary` if the page belongs in the header.

## Adding a new page (code-owned — rare)

1. Create `src/pages/<slug>.astro`.
2. Fetch whatever Sanity data you need via `fetchFromSanity`.
3. Add the slug to the `RESERVED` set in `src/pages/[slug].astro` so the catch-all doesn't also generate it.
4. Add a nav link in the Sanity `siteSettings` doc.

---

## Adding a new section block variant

Section blocks are the CMS-authored layout primitives on the home page and on flexible pages. Adding a new variant is a code change:

1. Add the variant to `sectionBlock` in `sanity/schemas/objects/sectionBlock.ts` (discriminant on `variant`).
2. Add the matching branch in `src/components/SectionBlock.astro`.
3. Redeploy the studio (`pnpm studio:deploy`) so editors can pick the new variant.

---

## What this starter does **not** include

By design — this is the `editable_brochure` archetype ceiling:

- No database. Bookings, member-only areas, persisted state → `app_lite`.
- No payment / checkout. External Stripe deep-links are OK, embedded checkout is not.
- No visitor auth. Sanity's auth is for editors only.
- No server runtime on the public site. All pages are pre-rendered at build time; Sanity updates trigger rebuilds via webhook.
- No client-side router or JS framework on the public site. The studio at `/studio` is the only hydrated surface.

If a brief requires any of the above, the plugin's `archetype-selection` skill should route to a different starter — see [`config/archetypes.json`](../../config/archetypes.json) and [`skills/archetype-selection/SKILL.md`](../../skills/archetype-selection/SKILL.md).

---

## References

- Archetype definition — [`config/archetypes.json#archetypes.editable_brochure`](../../config/archetypes.json)
- Stack policy — [`config/stack-policies.json#editable_brochure`](../../config/stack-policies.json)
- Feature support — [`config/feature-matrix.json`](../../config/feature-matrix.json)
- CMS decision rules — [`skills/cms-decision-rules`](../../skills/cms-decision-rules/SKILL.md)
- Design tokens derivation — [`skills/brand-system-rules`](../../skills/brand-system-rules/SKILL.md)
- SEO rules — [`skills/content-seo-standards`](../../skills/content-seo-standards/SKILL.md)
- Security baseline — [`skills/security-baseline`](../../skills/security-baseline/SKILL.md)
- QA thresholds — [`skills/qa-standards`](../../skills/qa-standards/SKILL.md)
- Sister starter — [`astro-brochure`](../astro-brochure/) (no-CMS variant)
