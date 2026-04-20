# QA — per-page and site-wide checklist

Run end-to-end on a built site before generating `qa-report.json`. Each item maps to a rule ID from [`SKILL.md`](SKILL.md).

## Run order

1. Build the site — block on any build or type error (`qa-build-error`, `qa-tsc-error`, `qa-lint-error`).
2. Serve the output.
3. For each route in `site-plan.routes`, run the per-page checks.
4. Run the site-wide checks once.
5. Aggregate to `qa-report.json`.

Running in this order means build failures abort early; you don't waste time on lighthouse against a broken build.

## Per-page checks

Run on every route, including a sample of up to 5 dynamic routes.

### Metadata
- [ ] `<title>` present, 45–65 chars (`qa-title-length`).
- [ ] `<title>` unique across the site (`qa-title-duplicate`).
- [ ] `<meta name="description">` present, 120–160 chars (`qa-meta-description-length`, `qa-meta-description-missing`).
- [ ] `<link rel="canonical">` present, absolute, and resolves 200 (`qa-canonical-missing`, `qa-canonical-resolves`).
- [ ] `og:title`, `og:description`, `og:image`, `og:type`, `og:url` present (`qa-og-missing`).
- [ ] `og:image` is 1200×630 or has explicit dimensions declared (`qa-og-image-dims`).
- [ ] `twitter:card` set; `twitter:*` fields match or fall back to OG.
- [ ] Favicons resolve: 32×32, 180×180, 512×512 (`qa-favicon-missing`).
- [ ] `<meta name="viewport">` present.

### Structure
- [ ] Exactly one `<h1>` (`qa-heading-multiple-h1`).
- [ ] No skipped heading levels (`qa-heading-skip-level`).
- [ ] One `<header>`, one `<main>`, one `<footer>`.
- [ ] `<nav>` present for top-level navigation.

### Images
- [ ] Every `<img>` has an `alt` attribute (`qa-image-missing-alt`).
- [ ] Every `<img>` has `width` + `height` (`qa-image-missing-dims`).
- [ ] No `<img>` returns 404 (`qa-image-broken`).
- [ ] Alt text doesn't start with "image of" or "picture of".

### Links
- [ ] No broken internal links (`qa-link-broken-internal`).
- [ ] External links with `target="_blank"` include `rel="noopener"`.
- [ ] Anchor targets exist on the page.
- [ ] No `href=""` or `href="#"` placeholders.

### Accessibility
- [ ] Lighthouse Accessibility ≥ archetype threshold (`qa-lh-a11y`).
- [ ] axe-core critical violations: 0 (`qa-axe-critical`).
- [ ] axe-core serious violations: 0 (`qa-axe-serious`).
- [ ] axe-core moderate violations within budget (`qa-axe-moderate`).
- [ ] WCAG AA contrast pass on text + background, accent + background (`qa-contrast-aa`).
- [ ] Every form control has an accessible name (`qa-form-label-missing`).
- [ ] Keyboard traversal passes: Tab/Shift+Tab, Enter, Space, Escape all work (`qa-keyboard-trap`).
- [ ] `:focus-visible` style renders on every interactive element.

### Performance (mobile, 4G throttle)
- [ ] Lighthouse Performance ≥ archetype threshold (`qa-lh-perf-mobile`).
- [ ] LCP ≤ archetype threshold (`qa-lcp-mobile`).
- [ ] CLS ≤ archetype threshold (`qa-cls`).
- [ ] TBT ≤ archetype threshold (`qa-tbt`).
- [ ] LCP element is a hero image, heading, or primary CTA.
- [ ] Above-the-fold images: `loading="eager"` + `fetchpriority="high"`.
- [ ] Below-the-fold images: `loading="lazy"`.

### SEO
- [ ] Lighthouse SEO ≥ archetype threshold (`qa-lh-seo`).
- [ ] URL is lowercase, kebab-case, no trailing slash (except `/`).
- [ ] `<meta name="robots">` matches intended index/noindex.

### Structured data
- [ ] Every JSON-LD block parses as valid JSON (`qa-structured-data-invalid`).
- [ ] Every JSON-LD block validates against schema.org.
- [ ] JSON-LD content matches visible on-page content (`qa-structured-data-mismatch`).
- [ ] Home: `Organization` present.
- [ ] Local business sites: `LocalBusiness` (or subtype) present on home.
- [ ] Event detail: `Event` with startDate/endDate/location/offers.
- [ ] Listing detail: `RealEstateListing` (or matching subtype).
- [ ] Blog post: `Article` with headline/datePublished/author/image.
- [ ] Detail pages: `BreadcrumbList` present.

### Third-party scripts
- [ ] Every `<script src>` to an external host is listed in `site-plan.thirdPartyScripts` (`qa-third-party-unlisted`).
- [ ] No `<script>` with `document.write`.
- [ ] No inline scripts without a content-security-policy-compatible nonce, if CSP is enforced.

## Site-wide checks

Run once across the full site.

### Sitemap & robots
- [ ] `/sitemap.xml` exists and is valid XML.
- [ ] `/sitemap.xml` references every route in `site-plan.routes` that is `index, follow` (`qa-sitemap-mismatch`).
- [ ] No sitemap entry points to a 404 or redirect chain.
- [ ] `/robots.txt` exists and references `/sitemap.xml` (`qa-robots-missing`).
- [ ] `/robots.txt` disallows `/admin`, `/_cms`, `/api`.

### 404 & redirects
- [ ] 404 page exists and is helpful (links home + top sections).
- [ ] Every migration-era redirect from `hostingPlan.notes` is in place.
- [ ] No redirect chain longer than 1 hop.

### Forms
- [ ] Contact form submits successfully in a test run (email/webhook reached, or DB row created).
- [ ] Honeypot or CAPTCHA in place for public forms.
- [ ] No form action points to a third-party host that isn't in `integrations`.

### Auth (app_lite)
- [ ] Sign-up, sign-in, password-reset, sign-out flows complete end-to-end.
- [ ] Magic-link email arrives within 60s in a test.
- [ ] Authenticated-only routes redirect unauthenticated visitors to sign-in.
- [ ] Sign-out clears session cookie and reloads an anonymous page.

### Payments (app_lite, e-commerce or donations)
- [ ] Stripe test-mode checkout completes in a test run.
- [ ] Successful payment triggers the webhook and creates the expected row.
- [ ] Failed payment surfaces a user-friendly error.
- [ ] Receipt email sends.

### Build output
- [ ] `pnpm build` exits 0 with no warnings containing "deprecated" or "error".
- [ ] `tsc --noEmit` exits 0.
- [ ] `pnpm lint` exits 0.
- [ ] No `.env` values or private keys in the built output (`qa-secret-exposed`).
- [ ] `PUBLIC_*` envs are the only ones exposed to the client.

### Domain & SSL
- [ ] Production domain resolves (or staging subdomain if pre-launch).
- [ ] SSL cert valid, not expiring within 30 days.
- [ ] `www.` ↔ apex redirect consistent with `hostingPlan.canonicalHost`.
- [ ] HTTP redirects to HTTPS.

### Analytics & consent
- [ ] Analytics snippet loads only after consent if `integrations` requires a consent banner (EU or US-state scope).
- [ ] Consent banner is WCAG-accessible (keyboard, screen reader, dismissible).
- [ ] Do-not-track respected if declared in the privacy policy.

### Legal pages
- [ ] Privacy policy linked from footer.
- [ ] Terms linked from footer.
- [ ] Accessibility statement linked from footer (if `requiredFeatures` includes `accessibility-statement`).
- [ ] "Last updated" date on each legal page.

### CMS studio (editable_brochure, app_lite with Sanity)
- [ ] Sanity studio URL resolves.
- [ ] Every schema from `contentModel.sanity` exists in the deployed studio.
- [ ] Preview link from a draft document resolves the live site preview URL.
- [ ] At least one admin editor invited and able to sign in.

### Supabase (app_lite)
- [ ] Every table from `contentModel.supabase` exists.
- [ ] Every table has an RLS policy (SELECT, INSERT, UPDATE, DELETE).
- [ ] A row inserted by an authenticated user visible only to that user (for per-user tables).
- [ ] Service-role key not present in the client bundle.

## Cross-browser screenshots

For each route, store:
- Desktop Chromium (1440×900).
- Mobile Chromium (390×844).
- Optional: Safari at both sizes if `requiredFeatures` mentions `media-player` or `booking`.

Screenshots are diffed against the previous run (same site) as a `low` finding when pixels differ materially — informational only, never blocking.

## Lighthouse config

- Preset: `desktop` and `mobile`.
- Throttling: `mobile` → simulated 4G, `desktop` → no throttling.
- Run each route 3× and report the median score.
- Record full HTML reports in `qa/lighthouse/<route>.html` and link from `qa-report.json`.

## Output budget

Findings under severity `low` are capped at 25 per run to keep the report reviewable. If more are found, collapse into a single summary finding per category with a count.

## When to skip a check

The only valid reasons to skip a check:
- The route is explicitly `noindex` (skip SEO-specific checks like title duplication).
- The page is an intentional error page (404) — skip structured-data, LCP, landmarks.
- The feature is disabled (e.g. no auth wired → skip auth flow).

Every skip is logged in `qa-report.json` under `skipped[]` with the reason — not silent.
