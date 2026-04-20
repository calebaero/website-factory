# `astro-brochure` starter

Static-first small-business website starter — the reference implementation of the **brochure** archetype in `website-factory`.

**Stack:** Astro v6 · TypeScript · Tailwind v4 · no CMS · no database · no auth.

This directory is copied into a client workspace by the plugin's `scaffold-site` skill, then customized deterministically from `site-brief.json` and `site-plan.json`. It is **also** intended to run standalone if copied out of the plugin repo — no runtime dependency on plugin code.

---

## Quickstart (standalone)

```bash
pnpm install
pnpm dev       # http://localhost:4321
pnpm build     # type-check + build static site to ./dist
pnpm preview   # preview the build
```

Requirements:
- **Node.js ≥ 22.12** (see `.nvmrc`).
- **pnpm ≥ 9** (see `.npmrc` — `engine-strict=true`).

---

## What ships out of the box

| Capability | Where |
| --- | --- |
| Shared layout with sticky header, mobile menu, footer | `src/layouts/BaseLayout.astro` + `src/components/Header.astro`, `Footer.astro`, `SiteNav.astro` |
| Home, About, Services, Service detail, Contact, FAQ, Gallery, Privacy, Terms, 404 | `src/pages/**` |
| Astro content collections — services, pages, FAQs, gallery, testimonials | `src/content.config.ts` + `src/content/**` |
| Design tokens (colors, type, radii, shadow, spacing, motion) | `src/styles/tokens.css` — CSS custom properties |
| Tailwind v4 theme wired to tokens | `src/styles/global.css` |
| SEO helper (title/description clamping, canonical, OG, Twitter) | `src/lib/seo.ts` + `src/components/SEO.astro` |
| Structured data (Organization/LocalBusiness, BreadcrumbList, FAQPage) | `src/lib/structured-data.ts` |
| Motion levels: `none` / `subtle` / `moderate` / `expressive` + `prefers-reduced-motion` | `src/styles/tokens.css` + `src/lib/motion.ts` |
| Accessible contact form (honeypot + min-fill-time + progressive JS upgrade) | `src/components/ContactForm.astro` + `src/lib/forms.ts` |
| Dynamic robots.txt (built from `site`) | `src/pages/robots.txt.ts` |
| Sitemap.xml via `@astrojs/sitemap` | configured in `astro.config.mjs` |
| CSP + security headers (Vercel + Netlify) | `vercel.json`, `public/_headers` |
| Placeholder gallery SVGs so the site renders on first run | `public/gallery/placeholder-*.svg` |

No JS framework runtimes, no client-side router, no hydration. Everything is pre-rendered HTML + a tiny amount of inline script for the mobile menu and the contact form enhancement.

---

## Customization contract

The plugin customizes this starter by **writing to a small set of well-known files**. If you're a human editing the starter directly, the same files are the right ones to touch. Anything else is an implementation detail.

### 1. `src/content/site.json` — the site profile

Single source of truth for brand name, tagline, contact details, address, social links, navigation, CTAs, and feature flags. This is the first file scaffold overwrites.

```jsonc
{
  "business": { "name": "…", "tagline": "…", "shortDescription": "…" },
  "contact":  { "email": "…", "phone": "…", "address": {…}, "hours": […] },
  "social":   { "instagram": "…", "linkedin": "…", … },
  "serviceArea": { "scope": "local", "cities": ["…"], "regions": ["…"] },
  "seo": { "defaultTitleFormat": "{page} — {business}", "homeTitleFormat": "{business}: {tagline}", "defaultOgImage": "/og-image.png", "locale": "en_US" },
  "nav": { "primary": [ { "label": "Home", "href": "/" }, … ], "footer": { "columns": […] } },
  "cta": { "primary": { "label": "…", "href": "/contact" } },
  "features": { "gallery": true, "faq": true, "testimonials": true, "newsletter": false, "map": true },
  "motionLevel": "subtle"
}
```

Everything else — headings, meta descriptions, JSON-LD — derives from these values. Rule: **never hard-code a brand value in a component**; reference `src/lib/site.ts`.

### 2. `src/styles/tokens.css` — design tokens

CSS custom properties for colors, typography, radii, shadows, and motion. The scaffold step replaces the values here using `site-plan.designTokens` (see [`skills/brand-system-rules`](../../skills/brand-system-rules/SKILL.md)).

Why CSS custom properties, not a Tailwind config file? Tailwind v4's `@theme` block in `global.css` reads these variables at build time. One place to change values → both Tailwind utilities and raw CSS pick them up.

### 3. `src/content/pages/*.mdx` — narrative pages

- `about.mdx` — the About page body.
- `privacy.mdx` — the Privacy Policy.
- `terms.mdx` — the Terms of Use.

Each file has YAML frontmatter (title, summary, SEO overrides) plus Markdown/MDX body. Scaffold replaces `[REPLACE_WITH_*]` sentinel tokens using `site-brief` data; any remaining tokens after scaffold are a bug.

### 4. `src/content/services/*.mdx` — service catalogue

Ships with three example services (`consultation`, `discovery`, `implementation`) that render on the Services index and at `/services/<slug>`. Scaffold rewrites these based on `site-plan.services[]` — add, remove, or replace as needed. The frontmatter schema is in `src/content.config.ts` and is enforced at build time.

### 5. `src/content/faqs/default-faqs.json` — FAQ items

Flat JSON array, one record per question. Scaffold replaces the array if the brief includes FAQs; otherwise keeps the defaults (with `[REPLACE_WITH_*]` tokens).

### 6. `src/content/gallery/gallery.json` + `public/gallery/*.svg` — gallery

JSON entries point to images in `public/gallery/`. The starter ships SVG placeholders so the page renders on first build without any client-provided imagery.

### 7. `src/content/testimonials/testimonials.json` — testimonials

Same pattern. Shown on the home page (featured only) and optionally on a dedicated testimonials section.

### 8. `.env.example` — environment variables

| Var | Purpose | Required? |
| --- | --- | --- |
| `PUBLIC_SITE_URL` | Canonical production URL — used for canonical tags, OG, sitemap, robots.txt. | Yes before launch |
| `PUBLIC_CONTACT_ENDPOINT` | External form endpoint (Formspree / Getform / Netlify / self-hosted). | No — form degrades to mailto |
| `PUBLIC_ANALYTICS_SRC` + `PUBLIC_ANALYTICS_SITE_ID` | Optional privacy-first analytics script (Plausible / Fathom / Umami). | No |

Nothing secret lives in `PUBLIC_*`. Real secrets (none by default on this archetype) belong in the host's env, never in the repo.

### 9. Assets the plugin replaces at scaffold time

| File | Replace with |
| --- | --- |
| `public/favicon.svg` | Client's mark |
| `public/og-image.svg` | A real 1200×630 PNG |
| `public/gallery/placeholder-*.svg` | Real photography (at `public/gallery/<slug>.<ext>`) |

---

## Replace-token inventory

Scaffold will fail the build if any of these remain after customization. Grep for them in CI:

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
[REPLACE_WITH_DATE]
[REPLACE_WITH_SITE_URL]
[REPLACE_WITH_FOUNDING_YEAR]
[REPLACE_WITH_INDUSTRY_OR_PROBLEM]
[REPLACE_WITH_CREDENTIAL_1..N]
[REPLACE_WITH_MEMBERSHIP]
[REPLACE_WITH_WARRANTY_DAYS]
[REPLACE_WITH_RETENTION_MONTHS]
[REPLACE_WITH_CONSULTATION_FEE]
[REPLACE_WITH_DISCOVERY_RANGE]
[REPLACE_WITH_TESTIMONIAL_1..N]
[REPLACE_WITH_AUTHOR_1..N]
[REPLACE_WITH_ROLE_1..N]
[REPLACE_WITH_ORG_1..N]
[REPLACE_WITH_GALLERY_CAPTION_1..N]
[REPLACE_WITH_GALLERY_ALT_1..N]
```

These are deliberately bracketed and all-caps so a regex in the `qa-run` skill can catch stragglers before launch.

---

## Motion levels

Set `motionLevel` in `site.json` to one of: `none` · `subtle` (default) · `moderate` · `expressive`.

How it works:

1. `BaseLayout.astro` writes the value to `<html data-motion="…">`.
2. `src/styles/tokens.css` uses the attribute selector to set `--motion-scale` (0 · 0.75 · 1 · 1.25).
3. Reusable components (buttons, `.motion-fade-in`, `.motion-rise`) multiply durations by `var(--motion-scale)`.
4. A `@media (prefers-reduced-motion: reduce)` rule clamps the scale to 0, disabling motion entirely — this override is unconditional and applies to every level.

When authoring new components, use `calc(var(--duration-base) * var(--motion-scale, 1))` for timings instead of hard-coded ms.

---

## SEO defaults

Every page renders:
- `<title>` clamped to ≤65 chars in the `{page} — {business}` format (home uses `{business}: {tagline}`).
- `<meta name="description">` clamped to ≤160 chars.
- `<link rel="canonical">` built from `Astro.site` and the request pathname.
- Open Graph + Twitter meta.
- BreadcrumbList JSON-LD on all non-home pages.
- Organization or LocalBusiness JSON-LD on the home page (type auto-picks based on `serviceArea.scope`).
- FAQPage JSON-LD on `/faq`.

Per-page SEO overrides live on the MDX frontmatter (`seoTitle`, `seoDescription`, `robots`).

See [`skills/content-seo-standards`](../../skills/content-seo-standards/SKILL.md) for the full rule set — this starter honors that spec.

---

## Security posture

The starter ships the brochure-archetype baseline from [`skills/security-baseline`](../../skills/security-baseline/SKILL.md):

- HTTPS (host-enforced) + `Strict-Transport-Security` with preload.
- Strict `Content-Security-Policy` (`default-src 'self'`, no `unsafe-inline` scripts, no third-party frames).
- `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`.
- No secrets in the client bundle — only `PUBLIC_*` env vars are exposed.
- Contact form uses a hidden honeypot + minimum fill time as bot mitigation.
- `.gitignore` covers `.env`, `.env.local`, `*.pem`, `*.key`.

Headers are delivered via `vercel.json` (Vercel) and `public/_headers` (Netlify / Cloudflare Pages) so the same config works across supported hosts.

If an analytics script or external form endpoint is wired, extend `script-src` / `connect-src` in **both** `vercel.json` and `public/_headers` — they must match.

---

## Project structure

```
astro-brochure/
├── astro.config.mjs         # Astro + Tailwind v4 vite plugin + sitemap + mdx
├── package.json             # scripts, pinned deps, engines
├── tsconfig.json            # extends astro/tsconfigs/strict
├── .env.example             # all PUBLIC_* vars documented with purposes
├── .nvmrc                   # 22.12.0
├── vercel.json              # CSP + security headers for Vercel
├── starter.json             # plugin manifest (scaffold reads this)
├── public/
│   ├── favicon.svg
│   ├── og-image.svg         # replace with 1200×630 PNG before launch
│   ├── _headers             # CSP + security headers for Netlify / Cloudflare Pages
│   └── gallery/             # placeholder SVGs; replace with real photos
└── src/
    ├── content.config.ts    # Astro content collections (v6 API)
    ├── content/
    │   ├── site.json        # ← site profile (scaffold overwrites)
    │   ├── pages/           # about.mdx, privacy.mdx, terms.mdx
    │   ├── services/        # consultation.mdx, discovery.mdx, implementation.mdx
    │   ├── faqs/            # default-faqs.json
    │   ├── gallery/         # gallery.json
    │   └── testimonials/    # testimonials.json
    ├── lib/
    │   ├── site.ts          # typed accessor over site.json
    │   ├── seo.ts           # title/description clamping, canonical, og
    │   ├── structured-data.ts # Organization / Breadcrumb / FAQ JSON-LD
    │   ├── motion.ts        # motion-level lookup
    │   └── forms.ts         # contact-form anti-spam helpers
    ├── styles/
    │   ├── tokens.css       # design tokens (scaffold overwrites)
    │   └── global.css       # @import "tailwindcss" + @theme + base + utilities
    ├── layouts/
    │   └── BaseLayout.astro
    ├── components/
    │   ├── SEO.astro
    │   ├── Header.astro
    │   ├── Footer.astro
    │   ├── SiteNav.astro
    │   ├── PageHeader.astro     # owns the page <h1>
    │   ├── SectionHeading.astro # h2 / h3 section head
    │   ├── Hero.astro
    │   ├── CTAButton.astro
    │   ├── ServiceCard.astro
    │   ├── Breadcrumb.astro
    │   ├── FAQ.astro
    │   ├── Gallery.astro
    │   ├── Testimonials.astro
    │   └── ContactForm.astro
    └── pages/
        ├── index.astro
        ├── about.astro
        ├── services/
        │   ├── index.astro
        │   └── [slug].astro
        ├── contact.astro
        ├── faq.astro
        ├── gallery.astro
        ├── privacy.astro
        ├── terms.astro
        ├── 404.astro
        └── robots.txt.ts
```

---

## Adding a new page

1. Create `src/content/pages/<slug>.mdx` with frontmatter matching the schema in `src/content.config.ts`.
2. Create `src/pages/<slug>.astro` that calls `getEntry('pages', '<slug>')`, renders with `<PageHeader>` + `<Content />`, and wraps in `<BaseLayout>`.
3. Add a nav link in `src/content/site.json#nav.primary` or `#nav.footer.columns`.

The sitemap is generated automatically. Add the page to the breadcrumb trail if it sits under another section.

---

## Adding a new service

Drop a new MDX file into `src/content/services/`. The `/services` index and the `/services/<slug>` detail route will pick it up on the next build. Sort order is controlled by the `order` frontmatter field.

---

## What this starter does **not** include

By design — this is the `brochure` archetype floor:

- No CMS. For client-edited content, use [`astro-sanity`](../astro-sanity/).
- No database, auth, bookings, e-commerce, or member-gated content. Those force the `app_lite` archetype.
- No events calendar, ticketing, or high-volume listings. Events and curated listings go on `editable_brochure`; feed-driven listings go on `app_lite`.
- No client-side routing / JS framework. Astro's zero-JS-by-default is a feature of this archetype.

If a brief requires any of the above, the plugin's `archetype-selection` skill should route to a different starter — see [`config/archetypes.json`](../../config/archetypes.json) and [`skills/archetype-selection/SKILL.md`](../../skills/archetype-selection/SKILL.md).

---

## References

- Archetype definition — [`config/archetypes.json#archetypes.brochure`](../../config/archetypes.json)
- Stack policy — [`config/stack-policies.json#brochure`](../../config/stack-policies.json)
- Design tokens derivation — [`skills/brand-system-rules`](../../skills/brand-system-rules/SKILL.md)
- SEO rules — [`skills/content-seo-standards`](../../skills/content-seo-standards/SKILL.md)
- Security baseline — [`skills/security-baseline`](../../skills/security-baseline/SKILL.md)
- QA thresholds — [`skills/qa-standards`](../../skills/qa-standards/SKILL.md)
