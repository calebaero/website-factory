---
name: content-seo-standards
description: Reference rules for content structure and SEO hygiene across every site the plugin produces — page titles, meta descriptions, heading hierarchy, image alt text, canonical URLs, sitemap.xml, robots.txt, structured data (JSON-LD), and local-business SEO. Auto-load whenever a task mentions SEO, meta tags, sitemap, Open Graph, JSON-LD, keyword targeting, page titles, canonical URLs, or content structure. Different thresholds apply per archetype. Not a user-invocable command.
user-invocable: false
---

# Content & SEO standards

Minimum bar every site produced by `website-factory` must hit. Read alongside [`../qa-standards/SKILL.md`](../qa-standards/SKILL.md) — QA enforces these at report time; this skill says what the right answer is.

## Per-page metadata

**Every** route in `site-plan.routes` needs all of the following rendered in the document head:

- `<title>` — 45–65 characters. Format: `{Page-specific} — {Business name}` except the home page, which is `{Business name}: {Tagline or primary keyword}`.
- `<meta name="description">` — 120–160 characters, ends in a period. No keyword stuffing.
- `<link rel="canonical">` — absolute URL. Dynamic routes must resolve to the specific canonical, not the pattern.
- `<meta name="robots">` — defaults to `index, follow`. Listing detail pages with stale/sold items: `noindex, follow` after a configured retention window.
- Open Graph: `og:title`, `og:description`, `og:image` (1200×630), `og:type` (`website` / `article` / `event` / `product`), `og:url`.
- Twitter: `twitter:card = summary_large_image`, same title/description/image.
- Favicon set: 32×32, 180×180 apple-touch, 512×512 maskable. No exceptions.

## Heading hierarchy

- Exactly one `<h1>` per page. The `<h1>` text should be the page's primary subject — typically matches the `<title>`'s lead clause but written for humans, not the search bar.
- `<h2>` for top-level sections; `<h3>` for subsections; no skipping levels (no `<h2>` → `<h4>`).
- Section components from `site-plan.sectionMap` render their own `<h2>` by default — authors do not add extra headings inside section body copy unless the section's `props.heading` field is set.

## URLs

- Lowercase, kebab-case, no trailing slash (except root `/`).
- Dynamic routes use semantic slugs, not ids: `/shows/2026-05-02-stillwater-night`, not `/shows/42`.
- No query strings as canonical URLs. If filters or paging are used, either:
  - Make them render server-side with a canonical pointing to the unfiltered page, or
  - Explicitly `noindex` the filtered variant.
- Redirects: every moved URL gets a 301 in `hostingPlan.notes` (deployment phase wires them).

## Images

- Every `<img>` has a meaningful `alt`. Decorative-only: `alt=""`.
- `width` and `height` attributes set so layout doesn't shift.
- Serve AVIF/WebP with a JPEG/PNG fallback.
- Hero and above-the-fold images: `loading="eager"` + `fetchpriority="high"`. Below-the-fold: `loading="lazy"`.
- LCP image has explicit `sizes` attr.

## Structured data (JSON-LD)

Minimum per archetype:

- **Always:** one `Organization` JSON-LD block on the homepage (name, url, logo, sameAs social links if any).
- **Local business:** if `site-brief.serviceArea.scope` is `local` or `regional`, add `LocalBusiness` (or a more specific subtype like `MusicVenue`, `RealEstateAgent`) with address, geo, openingHours, telephone.
- **Events:** every event page gets an `Event` block with `startDate`, `endDate`, `location`, `offers` (deep-link to tickets).
- **Real-estate listings:** every listing page gets a `RealEstateListing` block.
- **Blog posts:** `Article` with `headline`, `datePublished`, `author`, `image`.
- **FAQs:** `FAQPage` when a section renders Q/A pairs.
- **BreadcrumbList:** on every page except the root.

Structured data must match visible on-page content. The QA phase flags mismatches.

## Sitemap & robots

- `/sitemap.xml` is built from `site-plan.routes`. Static routes and dynamic routes both resolve to concrete URLs.
- `/robots.txt` references the sitemap and disallows `/admin`, `/_cms`, `/api`, and any known-private paths.
- `sitemapPriority` in `site-plan.routes` seeds per-URL priority; if missing, home = 1.0, primary sections = 0.8, detail pages = 0.6, legal/meta = 0.3.

## Keyword usage

`site-brief.seoKeywords` is a ranked list (most → least important). Rules:

- Target page (home or top-level section) gets the top 1–3 keywords woven into `<title>`, `<h1>`, first paragraph, and one internal link anchor.
- Do not stuff. If a phrase feels forced on reading aloud, it is forced.
- Long-tail keywords (4+ words) live on detail pages or blog posts, not the home page.
- Local SEO: city/region names appear in home `<title>`, footer, and at least one `LocalBusiness` JSON-LD address field.

## Content hierarchy per archetype

| Archetype | Blog surface | Events surface | Listings surface | Notes |
| --- | --- | --- | --- | --- |
| `brochure`          | MDX files, RSS if blog exists | — | — | Blog cadence must be weekly-or-slower; otherwise upgrade. |
| `editable_brochure` | Sanity `post` + RSS | Sanity `event` + ICS feed | Sanity-curated with hand-entered data | Sitemap rebuilt on CMS publish. |
| `app_lite`          | Sanity preferred; Supabase OK | Supabase `event` table | Supabase with ingest | Live index updates; sitemap regenerated on schedule. |

## Internal linking

- Every detail page links back to its parent listing (`Events → Event`, `Listings → Listing`).
- Every listing links to at least two related items (same town, same category, or same tag).
- Footer has: home, all top-level sections, legal pages, contact.
- No orphan pages. `site-plan.routes` entries must appear in the sitemap and either the nav, the footer, or be reachable from another page's body.

## Accessibility intersection

SEO and a11y overlap — the same heading discipline, alt text, and contrast rules apply in both places. See [`../qa-standards/SKILL.md`](../qa-standards/SKILL.md) for the a11y enforcement and [`../brand-system-rules/SKILL.md`](../brand-system-rules/SKILL.md) for contrast.

## Per-archetype thresholds

Thresholds the QA phase checks; set here so SEO isn't surprised at QA time.

| Metric | brochure | editable_brochure | app_lite |
| --- | --- | --- | --- |
| Lighthouse SEO | ≥ 95 | ≥ 95 | ≥ 90 |
| Lighthouse Performance (mobile) | ≥ 90 | ≥ 85 | ≥ 80 |
| CLS | ≤ 0.05 | ≤ 0.05 | ≤ 0.1 |
| LCP | ≤ 2.0s | ≤ 2.5s | ≤ 2.5s |
| Sitemap entries match `routes` | 100% | 100% | 100% |
| Structured data validates | 100% | 100% | 100% |

If a site cannot hit these, the deployment phase writes the gap into `qa-report.json` with severity; see [`../qa-standards`](../qa-standards/SKILL.md).

## Deep reference

[`checklists.md`](checklists.md) — per-page SEO pre-flight checklist and structured-data snippet catalogue.
