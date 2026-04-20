---
name: qa-standards
description: Reference rules for the QA gate every website-factory site must pass before deployment — Lighthouse thresholds, accessibility (WCAG AA), link checking, structured-data validation, cross-browser/device coverage, mobile responsiveness, broken-image detection, build-health checks, and qa-report.json schema. Thresholds vary per archetype (brochure is strictest; app_lite is most lenient). Auto-load whenever a task mentions QA, Lighthouse, accessibility audit, a11y, WCAG, broken links, performance budget, qa-report, or "is this ready to ship". Not a user-invocable command.
user-invocable: false
---

# QA standards

Purpose: define the bar a built site must clear before the deployment phase runs. These rules convert the QA phase's mechanical checks into a `qa-report.json` artifact the agency reviews.

**Source of truth for thresholds:** this file. **Source of truth for archetype rules:** [`../../config/archetypes.json`](../../config/archetypes.json).

## What QA runs on

QA runs against a built site served from `pnpm preview` (the static output) or `pnpm dev` for app_lite. Every route listed in `site-plan.routes` is visited. For dynamic routes (e.g. `/shows/[slug]`), QA generates a sample of up to 5 concrete URLs using seed data.

## Per-archetype thresholds

| Metric | brochure | editable_brochure | app_lite | Source |
| --- | --- | --- | --- | --- |
| Lighthouse Performance (mobile) | ≥ 90 | ≥ 85 | ≥ 80 | Google Lighthouse v11+ |
| Lighthouse Accessibility | ≥ 95 | ≥ 95 | ≥ 95 | Google Lighthouse v11+ |
| Lighthouse Best Practices | ≥ 95 | ≥ 90 | ≥ 90 | Google Lighthouse v11+ |
| Lighthouse SEO | ≥ 95 | ≥ 95 | ≥ 90 | Google Lighthouse v11+ |
| LCP (mobile, 4G throttle) | ≤ 2.0s | ≤ 2.5s | ≤ 2.5s | Lab |
| CLS | ≤ 0.05 | ≤ 0.05 | ≤ 0.1 | Lab |
| TBT / INP proxy | ≤ 200ms | ≤ 250ms | ≤ 300ms | Lab |
| Total JS shipped (homepage) | ≤ 120KB | ≤ 180KB | ≤ 280KB | Gzipped |
| axe-core critical/serious violations | 0 | 0 | 0 | Per page |
| axe-core moderate violations | ≤ 2 | ≤ 3 | ≤ 5 | Per page, total across sampled routes |
| Broken internal links | 0 | 0 | 0 | Any `href` that 404s |
| Broken images | 0 | 0 | 0 | Any `<img src>` that 404s |
| Sitemap entries match `routes` | 100% | 100% | 100% | `site-plan.routes` ↔ `/sitemap.xml` |
| Structured-data validation | pass | pass | pass | schema.org validator |
| Favicons present (32/180/512) | yes | yes | yes | Static check |
| `robots.txt` + sitemap link | yes | yes | yes | Static check |

If any row fails, QA writes an entry to `qa-report.json` with severity. See [`checklists.md`](checklists.md) for the full per-page list.

## Severity model

- **`critical`** — blocks deployment. Site cannot ship until fixed. Examples: broken home page, WCAG AA contrast fail, broken canonical URL, checkout flow errors on `app_lite`, expired SSL cert, exposed secrets.
- **`high`** — blocks deployment unless the agency explicitly overrides with a written reason. Examples: Lighthouse performance below threshold on the homepage, moderate axe violations above budget, missing Open Graph image.
- **`medium`** — ship with a known-issue note. Examples: one detail page's LCP slightly over budget, non-critical axe violations.
- **`low`** — nice to fix; does not block. Examples: an extra moderate a11y violation on an obscure page, sub-optimal image compression.

Severity is set by the rule, not the agency — consistency matters.

## Accessibility (a11y)

Beyond Lighthouse and axe numeric scores, QA checks:

- **Keyboard traversal.** Every interactive element reachable via Tab, Shift+Tab, Enter, Space, and Escape without mouse. No focus trap outside modals. Visible `:focus-visible` style on every interactive element.
- **Screen-reader labels.** Every `<button>`, `<a>`, `<input>`, `<select>` has an accessible name (text content, `aria-label`, or `aria-labelledby`). No "icon-only" button without a label.
- **Landmark regions.** Each page has exactly one `<header>`, one `<main>`, and one `<footer>`. Sidebars/asides use `<aside>`. Navigation uses `<nav>`.
- **Form labels.** Every form control has a `<label for="...">` or an `aria-label`. Error messages are announced via `aria-live` or programmatically linked via `aria-describedby`.
- **Color contrast.** WCAG AA at minimum (4.5:1 body; 3:1 large text). Measured on rendered pixels, not token values — gradients and overlays are checked. Rule from [`../brand-system-rules/reference.md`](../brand-system-rules/reference.md).
- **Motion respect.** `prefers-reduced-motion: reduce` disables non-essential animation. Any `animationLevel` setting still respects this.
- **Alt text quality.** No alt text that starts with "image of" or "picture of". Decorative images use `alt=""`. Meaningful images describe content, not filename.

## Performance

- **LCP element identified per page.** QA reports which element is the LCP — should be a hero image, hero heading, or primary CTA on the homepage. If LCP is a background GIF or offscreen SVG, that's a finding.
- **No unused JS over 50KB gzipped** shipped to the browser on any route.
- **Font loading:** exactly one primary face preloaded; `font-display: swap`. No FOIT (invisible text) longer than 100ms.
- **Above-the-fold images:** hero images served as AVIF + WebP with JPEG fallback, `loading="eager"`, `fetchpriority="high"`, explicit `width` and `height`.
- **Below-the-fold images:** `loading="lazy"`.
- **No layout shift** on first viewport paint (CLS target per archetype table).
- **Third-party scripts:** every `<script src="third-party.example.com">` listed in `site-plan.thirdPartyScripts` with a reason. Unlisted scripts are a `high` finding.

## SEO

Re-verifies the per-page rules from [`../content-seo-standards/SKILL.md`](../content-seo-standards/SKILL.md) at runtime — because planning-time metadata can drift when section components are composed.

- Every route has a unique `<title>`.
- Every route has a canonical URL that resolves (not a 404 or redirect chain).
- Every route has OG + Twitter cards.
- Structured data validates and matches visible content.
- `/sitemap.xml` parses, references only routes that 200-OK.
- `/robots.txt` references `/sitemap.xml`.

## Cross-browser / cross-device

Baseline matrix — every route gets a screenshot on:

- Desktop: Chromium (latest) at 1440×900.
- Mobile: Chromium (latest) at 390×844 (iPhone 14-class).
- Optional (per brief): Safari (latest) if `requiredFeatures` includes `media-player` or `booking`.

Visual diffs aren't required to pass QA, but screenshots are stored so humans can eyeball them.

## Build health

- **Build succeeds** with `pnpm build` (or starter-specific command) cleanly — zero errors, zero warnings that include the word "deprecated".
- **TypeScript:** `tsc --noEmit` passes. Zero `any` introduced outside third-party shims. Zero `@ts-ignore` without a line-level reason comment.
- **Lint:** `pnpm lint` passes with the starter's ESLint config.
- **Tests (if shipped):** every starter's smoke test passes.
- **Bundle:** no `.map` files in the production output (or opt-in only for error tracking).
- **Env vars:** no secret values in the built output. Public values are prefixed (`PUBLIC_*` for Astro/SvelteKit). Missing required envs fail the build.

## Link checking

- Every internal `<a href>` resolves to a route that exists in `site-plan.routes`.
- External links: `rel="noopener"` when `target="_blank"`. QA does not block on external link liveness (the target site may be down), but logs non-200 external links as `low` findings.
- Anchor links (`#section`): target id exists on the page.
- No link has empty `href=""` or `href="#"` as a placeholder.

## Structured-data validation

Every JSON-LD block:
- Parses as valid JSON.
- Validates against schema.org (via the [schema.org validator](https://validator.schema.org/)).
- Matches visible on-page content (e.g. `Event.startDate` matches the date shown on the page, within timezone tolerance).

Mismatches produce a `high` finding — Google penalizes structured-data spam.

## qa-report.json schema

```json
{
  "qaReportVersion": "1.0.0",
  "siteId": "stillwater-hall",
  "archetype": "editable_brochure",
  "runAt": "2026-04-19T10:00:00.000Z",
  "summary": {
    "status": "pass | fail | pass-with-warnings",
    "criticalCount": 0,
    "highCount": 0,
    "mediumCount": 2,
    "lowCount": 7
  },
  "lighthouse": {
    "home": { "performance": 92, "accessibility": 98, "bestPractices": 95, "seo": 100 },
    "…": {}
  },
  "findings": [
    {
      "id": "finding-001",
      "severity": "medium",
      "category": "performance",
      "rule": "qa-lcp-mobile",
      "route": "/shows/2026-05-02-stillwater-night",
      "message": "LCP is 2.7s; archetype threshold is ≤ 2.5s.",
      "suggestion": "Preload the hero image for this route."
    }
  ],
  "screenshots": ["/qa/screenshots/home-desktop.png", "..."],
  "lighthouseReports": ["/qa/lighthouse/home.html", "..."]
}
```

The deployment phase reads this file and refuses to deploy when `summary.status = "fail"` (any `critical`, or any `high` without an override).

## Rule IDs

Rule IDs are stable across runs so findings can be tracked over time. Prefix: `qa-`. Append a short kebab tag.

- `qa-lh-perf-mobile` — Lighthouse Performance mobile below threshold.
- `qa-lh-a11y` — Lighthouse Accessibility below threshold.
- `qa-lh-bp` — Lighthouse Best Practices below threshold.
- `qa-lh-seo` — Lighthouse SEO below threshold.
- `qa-lcp-mobile` — LCP over archetype threshold.
- `qa-cls` — CLS over archetype threshold.
- `qa-tbt` — Total Blocking Time over threshold.
- `qa-axe-critical`, `qa-axe-serious`, `qa-axe-moderate` — axe-core violations.
- `qa-contrast-aa` — WCAG AA contrast fail (critical).
- `qa-contrast-aaa` — WCAG AAA target miss (low).
- `qa-link-broken-internal`, `qa-link-broken-external` — HTTP non-200.
- `qa-image-broken` — `<img>` that 404s.
- `qa-image-missing-alt` — `<img>` without an `alt` attribute.
- `qa-image-missing-dims` — `<img>` without `width` and `height`.
- `qa-heading-multiple-h1`, `qa-heading-skip-level` — heading hierarchy.
- `qa-title-length`, `qa-title-duplicate` — `<title>` issues.
- `qa-meta-description-length`, `qa-meta-description-missing` — description issues.
- `qa-canonical-missing`, `qa-canonical-resolves` — canonical URL issues.
- `qa-og-missing`, `qa-og-image-dims` — Open Graph issues.
- `qa-sitemap-mismatch` — sitemap has routes not in plan, or vice versa.
- `qa-robots-missing` — `/robots.txt` missing or doesn't reference sitemap.
- `qa-structured-data-invalid`, `qa-structured-data-mismatch` — JSON-LD issues.
- `qa-favicon-missing` — favicon set incomplete.
- `qa-build-error`, `qa-tsc-error`, `qa-lint-error`, `qa-test-fail` — build health.
- `qa-secret-exposed` — secret value in built output (critical).
- `qa-env-missing` — required env var not set at build time.
- `qa-keyboard-trap` — focus gets trapped outside a modal.
- `qa-form-label-missing` — form control without accessible name.
- `qa-third-party-unlisted` — `<script>` to a host not in `thirdPartyScripts`.

## Override protocol

An agency reviewer may override a `high` finding by adding an entry to `qa-report.overrides[]`:

```json
{
  "findingId": "finding-003",
  "reason": "Third-party chat widget is unavoidable; vendor ships 180KB.",
  "approvedBy": "agency-lead@…",
  "approvedAt": "2026-04-19T10:45:00.000Z"
}
```

Overrides are logged; deployment proceeds; the next run picks the issue up again unless the underlying cause is fixed.

**Cannot be overridden:** any `critical` finding. Critical means the site is broken or unsafe and must be fixed, no matter how urgent the launch.

## Deep reference

[`checklists.md`](checklists.md) — the complete per-page QA checklist, keyed to rule IDs.
