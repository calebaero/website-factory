# build-site — pre-handoff checklist

Run through this before marking `workflowStatus.build = "complete"` and pointing the user at `/website-factory:add-cms` or `/website-factory:qa-site`. If any `[ ]` stays unchecked, either fix inline or leave a clear todo and drop `workflowStatus.build` to `"failed"` with the reason in history.

## Upstream state

- [ ] `workflowStatus.createSite`, `copyStarter`, `applyBrief`, `renderManifest`, `smokeCheck` all `complete` on entry.
- [ ] Brief at `marker.briefPath` exists and still parses.
- [ ] Site-plan at `sites/<slug>/site-plan.json` was consulted if present.

## Design tokens

- [ ] The starter's `designTokens` file contains a concrete value for every color in `design-tokens.json.colors`.
- [ ] `--font-heading` and `--font-body` are set; family names with spaces are wrapped in quotes.
- [ ] `--motion-duration` and `--motion-ease` reflect `brief.animationLevel`.
- [ ] Contrast verified: text/background ≥ 4.5:1, accent/background ≥ 3:1. Failures nudged or documented in `build-status.md`.
- [ ] Missing color anchors from `design-tokens.json.missingColorAnchors[]` filled with neutrals and recorded in todos.

## Site profile

- [ ] `business.name`, `business.description` from brief (no starter defaults leaked).
- [ ] `nav.primary[]` lists every page in `brief.pagesRequired[]`, in brief order; home resolves to `/`, others to `/<slug>`.
- [ ] `nav.legal[]` lists every `brief.legalPages[]` entry.
- [ ] `footer.columns[]` renders when populated; no empty column headings.
- [ ] `primaryCTA` is set and its `target` resolves (internal anchor, existing route, or external URL).
- [ ] `seo.defaults` populated; `siteUrl` is either a brief value or a `[REPLACE_WITH_SITE_URL]` token.
- [ ] `motionLevel` mirrors `brief.animationLevel` (default `subtle`).
- [ ] `theme.designStyle` mirrors `brief.designStyle`.

## Routes and sections

- [ ] Every `brief.pagesRequired[]` slug has a route file that exists and imports the starter's section components only (no brand-new sections).
- [ ] Every page has exactly one `<h1>`; no skipped heading levels.
- [ ] Every section has a stable `id`.
- [ ] `plan.sectionMap[slug]` (or `content-seed.json[slug]`) was honoured in order. Any deviation is noted in the build log.
- [ ] Features in `brief.requiredFeatures` that are allowed on this archetype are rendered. Disallowed ones surface a refusal; unshipped ones add a todo.

## SEO

- [ ] Every page has a unique `<title>` in the 45–65 char range.
- [ ] Every page has a `<meta name="description">` in 120–160 chars ending with a period.
- [ ] Every page has a canonical URL (or a build-time helper that will resolve one).
- [ ] Every page has `og:title`, `og:description`, `og:image`, `og:url`, `og:type`.
- [ ] `twitter:card=summary_large_image` present.
- [ ] JSON-LD present and matches visible content. At minimum `Organization` on home.
- [ ] `/robots.txt` references `/sitemap.xml`.

## Forms and integrations

- [ ] Every rendered form has a honeypot field (per [`../security-baseline/SKILL.md`](../security-baseline/SKILL.md)).
- [ ] No form action points to a hardcoded external URL that was not in `brief.integrations[]`.
- [ ] `PUBLIC_CONTACT_ENDPOINT` (astro-*) or inquiries endpoint (sveltekit-business) is either wired to an integration the brief listed, or a todo tracks the missing value.

## Content

- [ ] Every structural `[REPLACE_WITH_*]` token whose value is in the brief has been resolved.
- [ ] Remaining `[REPLACE_WITH_*]` tokens are each tracked by a `marker.todo[]` item.
- [ ] No `lorem ipsum`, `TODO:` strings, or `TBD` tokens shipped in the final render (check via Grep).
- [ ] Placeholder copy upgraded to first-pass production only when `brief.contentSource in { "ai-drafted", "mixed" }`.
- [ ] Fabricated testimonials, prices, hours, or addresses: zero.

## Legal

- [ ] Every `brief.legalPages[]` has a real page at the starter's expected path.
- [ ] Each legal page carries a "Last updated: <date>" banner and an attorney-review notice.
- [ ] No legal page contains an unresolved `[REPLACE_WITH_JURISDICTION]` without a todo.

## Features (sveltekit-business only)

- [ ] `src/lib/features.ts` exports a flag for every `brief.requiredFeatures` entry that maps to a PUBLIC_FEATURE_* env var.
- [ ] `.env.example` PUBLIC_FEATURE_* block matches `plan.featureFlags`.
- [ ] `src/lib/server/data/memory/seed.ts` contains offline seed data that matches `content-seed.json`.

## Motion and interactive

- [ ] `<html data-motion-level>` (or starter equivalent) is set.
- [ ] Every entry in `brief.interactiveElements[]` either renders or has a todo.
- [ ] `prefers-reduced-motion: reduce` is honoured — verified by a quick read of the starter's global CSS.

## Artifacts

- [ ] `${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest --project <site-dir>` exits `0`.
- [ ] `${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check --project <site-dir>` exits `0` (warnings OK; run with `--strict` if the user wants the tighter gate).

## Build-time sanity (if installed)

- [ ] `pnpm -C <site-dir> check` exits `0` (skip if `node_modules/` absent).
- [ ] `pnpm -C <site-dir> build` exits `0` and emits no deprecation warnings (skip if `node_modules/` absent).

## Marker

- [ ] `workflowStatus.build = "complete"`.
- [ ] `history[]` has a `build-site:complete` entry with page / section / todo counts.
- [ ] `todo[]` is accurate: all resolved items removed, new items appended with stable ids.
- [ ] `updatedAt` is now.
