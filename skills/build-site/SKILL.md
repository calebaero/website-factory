---
name: build-site
description: Take a scaffolded project and implement the site end-to-end — routes, sections, content structure, nav/footer, design tokens, forms, gallery, FAQ, local SEO, motion, interactive elements — by reading the marker, site-manifest, content-seed, design-tokens, and (if present) site-plan. Resolves every remaining `[REPLACE_WITH_*]` token. When the brief's contentSource allows AI-drafted copy, upgrades placeholder content into coherent first-pass production content. Does not wire CMS, run QA, or deploy.
argument-hint: [site-dir]
disable-model-invocation: true
allowed-tools: Read, Write, Edit, Glob, Grep, Bash(mkdir:*), Bash(ls:*), Bash(cat:*), Bash(pnpm check:*), Bash(pnpm build:*), Bash(pnpm -C:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/render-manifest.mjs:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/smoke-check.mjs:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check:*)
---

# build-site

User-invocable: `/website-factory:build-site [site-dir]`.

Turns the scaffolded project into a coherent, content-complete first pass. Reads the marker, rendered artifacts, and (when present) the site-plan; writes to the starter's route files, section components, content files, design-tokens CSS, and SEO configuration until the site is free of `[REPLACE_WITH_*]` tokens and every page in the brief is implementable.

**Do not wire a CMS here.** Sanity and Supabase wiring live in `/website-factory:add-cms`. **Do not run QA.** That is `/website-factory:qa-site`. **Do not deploy.** That is `/website-factory:deploy-preview`. Build focuses on code + content on disk.

## Inputs

| Source | What |
| --- | --- |
| Argument | `[site-dir]` — absolute or relative path to a scaffolded project (has `.website-factory-project.json`). Optional; defaults to the most recently-updated project under the workspace root. |
| Marker | `<site-dir>/.website-factory-project.json` — starter id, archetype, stack, briefPath, todo[]. |
| Manifest | `<site-dir>/site-manifest.json` — pages, nav, CTA, features, workflow status. |
| Seed | `<site-dir>/content-seed.json` — per-page section scaffolds and TODO markers. |
| Tokens | `<site-dir>/design-tokens.json` — normalized colors, typography, motion, spacing. Flags `missingColorAnchors[]`. |
| Plan | `sites/<client-slug>/site-plan.json` if it exists — authoritative routes, sectionMap, contentModel, featureFlags, qaChecklist. Read via `marker.briefPath` → plan lives next to the brief. |
| Brief | `marker.briefPath` — the original brief, for `contentSource`, `toneOfVoice`, `seoKeywords`, `serviceArea`, `integrations`. |
| Starter contract | [`../../starters/<id>/starter.json`](../../starters/) — customization contract: where to write site profile, design tokens, pages, legal, sanity schemas (astro-sanity), adapters/routes (sveltekit-business), `replaceTokens[]`. |
| Reference skills | [`brand-system-rules`](../brand-system-rules/SKILL.md), [`content-seo-standards`](../content-seo-standards/SKILL.md), [`qa-standards`](../qa-standards/SKILL.md) (for build-time a11y/SEO rules), [`security-baseline`](../security-baseline/SKILL.md) (for CSP + forms). |

## Outputs

Written back into `<site-dir>`. The skill never writes outside the project directory except to update marker/artifact files it already owns.

| Region | What changes |
| --- | --- |
| `src/content/site.json` **or** `src/content/site.fallback.json` **or** `src/lib/content/site.fallback.json` | Site profile complete — business, contact, nav, footer, primaryCTA, SEO defaults, motion level, legal pages. Depends on starter; use the `siteProfile` or `siteFallback` key in `starter.json#customizationContract`. |
| Starter route files | Every page slug in `brief.pagesRequired[]` has an implemented route. astro-*: `src/pages/<slug>.astro` (or MDX renderer pointing at `src/content/pages/<slug>.mdx`). sveltekit-business: `src/routes/<slug>/+page.svelte` (+ `+page.server.ts` where data fetches are needed). |
| Section components / content | Every section in `content-seed.json[<slug>]` (or `plan.sectionMap[<slug>]`) is rendered — hero, intro, features, testimonials, faq, gallery, cta, etc. Content pulled from seed; upgraded if AI-drafted allowed (see step 6). |
| Design-tokens CSS | The starter's `designTokens` file (e.g. `src/styles/tokens.css`, `src/lib/styles/tokens.css`). Every color, radius, font-family, motion duration from `design-tokens.json` reflected as a CSS custom property. |
| Legal pages | `src/content/pages/privacy.mdx` + `src/content/pages/terms.mdx` (astro-*) or `src/routes/legal/privacy/+page.svelte` + `src/routes/legal/terms/+page.svelte` (sveltekit-business). Driven by `brief.legalPages[]`. |
| Feature flags (sveltekit-business) | `src/lib/features.ts` and `.env.example` — PUBLIC_FEATURE_* mirrors `plan.featureFlags` / `brief.requiredFeatures` clamped to the archetype's `allowedFeatures`. |
| SEO defaults | Per-route `<title>` + `<meta>` block (astro-* via SEOHead component or MDX frontmatter; sveltekit-business via `+layout.svelte` slots + per-route props). Follows [`content-seo-standards`](../content-seo-standards/SKILL.md). |
| Sitemap + robots.txt | `public/robots.txt` references `/sitemap.xml` per [`qa-standards`](../qa-standards/SKILL.md). Sitemap generation — the starter already wires it; verify and feed it the final route list. |
| `site-manifest.json` etc. | Re-rendered via `wf-render-manifest` as the last step so the machine-readable view matches what was authored. |
| Marker | `workflowStatus.build` → `complete` on success. `todo[]` — resolved items removed, new follow-ups appended if authoring raised them. `history[]` appended. |

## Steps

### 1 — Load state

1. Resolve the site-dir (argument, or the most recently-updated project under `WEBSITE_FACTORY_WORKSPACE_ROOT` → `~/websites`).
2. Read `.website-factory-project.json`. Stop if the file is missing or `markerVersion !== "1.0.0"`.
3. Confirm the upstream phases are complete: `workflowStatus.createSite`, `copyStarter`, `applyBrief`, `renderManifest`, `smokeCheck` must all be `complete`. If any is `pending`/`failed`, stop and point the user at `/website-factory:scaffold-site --resume`.
4. Read the companion artifacts: `site-manifest.json`, `content-seed.json`, `design-tokens.json`, `build-status.md`.
5. Read the starter manifest at `../../starters/<chosenStarter>/starter.json` (resolve via `repoRoot`) — needed for customization contract, `replaceTokens[]`, supported features.
6. Resolve the brief at `marker.briefPath`. Read it and remember `contentSource`, `toneOfVoice`, `seoKeywords`, `serviceArea`, `integrations`, `animationLevel`, `interactiveElements[]`, `imagesLogoAvailability`.
7. Look for `sites/<marker.projectSlug>/site-plan.json`. If present, it is authoritative for `routes`, `sectionMap`, `contentModel`, `featureFlags`, `designTokens`, and `security`. If absent, fall back to `site-manifest.json` + `content-seed.json`.

If the brief references `contentSource = "client-provided"` and `content-seed.json` has sections with only TODO copy, warn the user: "Brief marks content as client-provided; I will leave TODO markers in place rather than drafting copy. Pass `--allow-ai-content` in conversation to override, or run `/website-factory:init-client-brief` again to flip `contentSource`."

### 2 — Build the work list

Produce an in-memory plan of edits. Group by file; do not start writing yet.

Per-starter route map:

- **astro-brochure** / **astro-sanity**:
  - `src/pages/index.astro` → home page.
  - `src/pages/<slug>.astro` or `src/content/pages/<slug>.mdx` → every non-home page.
  - `src/content/site.json` (astro-brochure) or `src/content/site.fallback.json` (astro-sanity) → shared site profile.
  - `src/content/services/*.mdx` if `brief.requiredFeatures` includes anything that maps to a services listing.
  - `src/content/faqs/default-faqs.json` if `requiredFeatures` includes `faq`.
  - `src/content/gallery/` if `requiredFeatures` includes `gallery`.
  - `src/content/pages/privacy.mdx` + `src/content/pages/terms.mdx` for `brief.legalPages[]`.
  - `src/styles/tokens.css` — design tokens sweep.
- **sveltekit-business**:
  - `src/routes/+page.svelte` → home.
  - `src/routes/<slug>/+page.svelte` (+ `+page.server.ts` when the page loads data) per non-home page.
  - `src/lib/content/site.fallback.json` — shared site profile.
  - `src/lib/features.ts` and `.env.example` — feature flags.
  - `src/lib/styles/tokens.css` — design tokens sweep.
  - `src/lib/server/data/memory/seed.ts` — seed content for offline mode (matches `content-seed.json` so `pnpm dev` works without Supabase).
  - `src/routes/legal/privacy/+page.svelte` + `src/routes/legal/terms/+page.svelte` for legal pages.
  - Do **not** edit `src/lib/server/data/supabase/*` or adapter factory here — that is `/website-factory:add-cms`.

For each page slug, list the sections from `plan.sectionMap[slug]` (preferred) or `content-seed.json[slug]` (fallback). Every section gets an `id` of the form `<slug>-<type>-<n>` and maps to a starter component (hero, intro, features, testimonials, faq, gallery, cta, form, map).

Respect `plan.featureFlags` and the archetype's `allowedFeatures` / `disallowedFeatures` in [`../../config/archetypes.json`](../../config/archetypes.json). A feature `false` in the flags or `disallowed` for the archetype never gets code — surface it in the report as "skipped".

### 3 — Design-tokens sweep

Rewrite the tokens CSS file so every declaration matches `design-tokens.json`:

- `--color-primary`, `--color-secondary`, `--color-accent`, `--color-background`, `--color-text`, `--color-muted`, `--color-border` — one per color in the tokens object. Use `replaceCssVar`-style precision: keep the existing declaration line structure where possible (indent, trailing comment); only the value changes.
- `--font-heading`, `--font-body`, `--font-mono` — from `typography.*`. Wrap family names with spaces in quotes.
- `--radius-sm`, `--radius-md`, `--radius-lg` — from `radii` (fallback to starter defaults if the tokens object omits a key).
- `--shadow-sm`, `--shadow-md`, `--shadow-lg` — from `shadows`.
- `--motion-duration`, `--motion-ease` — derived from `motion` scale (none/subtle/moderate/expressive). Record the mapping from [`brand-system-rules/reference.md`](../brand-system-rules/reference.md).

If `design-tokens.json.missingColorAnchors[]` includes `primary`, `background`, or `text`, fill with the neutral defaults from [`brand-system-rules`](../brand-system-rules/SKILL.md) and add an `openQuestions` entry to `build-status.md` noting the fallback.

Verify contrast per [`brand-system-rules`](../brand-system-rules/SKILL.md): text/background ≥ 4.5:1; accent/background ≥ 3:1. If a pair fails, do not silently ship — prefer nudging the shade (darken text or background) toward the nearer threshold, then record the choice in `build-status.md`.

### 4 — Site profile + shell (nav, footer, CTA, SEO defaults, motion, legal)

Open the starter's site-profile JSON (`siteProfile` or `siteFallback` per `starter.json#customizationContract`) and fill:

- `business.name`, `business.description`, `business.tagline` (if brief has one, else derive one sentence from `websiteGoal`).
- `contact.email`, `contact.phone`, `contact.address` — use brief values where present; leave empty string for unknown (starter handles empty-render).
- `nav.primary[]` — `brief.pagesRequired[]` with `home` → `/` and all others → `/<slug>`.
- `nav.legal[]` — one entry per `brief.legalPages[]` (`privacy-policy` → `/privacy`, `terms-of-service` → `/terms`, `cookie-policy` → `/cookies`, `accessibility-statement` → `/accessibility`).
- `footer.columns[]` — `Explore` (primary nav) and `Legal` (legal pages). Add `Services` column only if the brief implies multiple services.
- `primaryCTA` — `{ label, kind, target }` from `brief.primaryCTA`. Resolve target to an in-site URL when possible (`kind: "contact"` → `/contact`).
- `seo.defaults` — `siteUrl` (from `hostingPlan` or `[REPLACE_WITH_SITE_URL]` left for deploy-preview), default OG image placeholder (`/og-default.png`), twitter handle (if in `integrations`).
- `motionLevel` — mirror `brief.animationLevel` (default `subtle`).
- `theme.designStyle` — mirror `brief.designStyle`.
- `featureFlags` block — only the flags this starter recognizes (the feature-flag map lives in `starter.json` where applicable, e.g. sveltekit-business).

Respect the starter's existing keys — do not invent new ones, do not drop ones the starter uses. When in doubt, read the existing file first, deep-merge brief values over the starter defaults, keep anything unclaimed.

For sveltekit-business, also update:

- `src/lib/features.ts` — export feature-flag constants matching `plan.featureFlags`.
- `.env.example` — uncomment / annotate the PUBLIC_FEATURE_* block so the brief's flags are the ones live at `pnpm dev`.
- `src/lib/server/data/memory/seed.ts` — populate memory seed with concrete data for every page/entity in `content-seed.json` (so offline mode renders the real site, not placeholder lorem).

### 5 — Page authoring (per route)

Work page-by-page in this order: `home` → primary-nav pages in brief order → secondary → legal. For each page:

1. **Open the route file.** Create it if the starter didn't ship one for this slug.
2. **Import the section components the starter provides.** astro-*: components under `src/components/sections/*.astro`. sveltekit-business: components under `src/lib/components/sections/*.svelte`. If a section type is not shipped by the starter, use the nearest alternative and add a `todo` item `id=missing-component-<type>` to the marker instead of writing a brand-new component.
3. **Render the sections in order** from `plan.sectionMap[slug]` (or `content-seed.json[slug]`). Each section's props come from the same seed. Keep the section `id` attribute stable so anchor links from nav/CTA work.
4. **Page metadata** — set `title` and `description` per [`content-seo-standards`](../content-seo-standards/SKILL.md):
   - Home title: `{businessName}: {tagline}` (≤ 65 chars). Else: `{pageTitle} — {businessName}`.
   - Description: 120–160 chars, one sentence, ends in `.`, not keyword-stuffed.
   - Canonical: absolute URL when `PUBLIC_SITE_URL` is set; otherwise leave the `<link rel="canonical">` in a form the site helper resolves at build time.
   - OG image: `/og-<slug>.png` placeholder; note to the todo list that the image asset still needs creation.
5. **JSON-LD** — per page type. `Organization` on home; `LocalBusiness` if the brief has a `serviceArea.regions[]`; `FAQPage` on a page that includes FAQ sections; `BreadcrumbList` when depth > 1. Match visible content (no spam).
6. **Heading hierarchy** — exactly one `<h1>` per page; no skipped levels.
7. **Forms** — the contact form section uses the starter's `<ContactForm>` component. Wire the endpoint from `brief.integrations[]` when an email-capture service is listed; otherwise leave `PUBLIC_CONTACT_ENDPOINT` unset and add a todo. Every form keeps the starter's honeypot field per [`security-baseline`](../security-baseline/SKILL.md).
8. **Gallery / FAQ** — only render when `requiredFeatures` includes them and the archetype allows. Gallery entries come from `content-seed.gallery`; FAQ items from `content-seed.faq`. If seed is empty, emit an empty state + todo rather than drafting speculative items.

### 6 — Content: placeholder → first-pass production

Branch on the brief's content policy:

- **`contentSource in { "ai-drafted", "mixed" }`** — upgrade every section's placeholder copy to concrete, on-brand first-pass content:
  - Tone from `brief.toneOfVoice` (`professional`, `friendly`, `authoritative`, etc.).
  - Length per section: hero headline ≤ 60 chars, subheadline ≤ 140, body paragraphs 60–120 words, CTA label ≤ 40 chars.
  - Never invent testimonials — leave a TODO placeholder and a todo item. Never invent specific facts (hours, addresses, prices) the brief did not supply — same treatment.
  - Cite brief fields when generating (e.g. `serviceArea.regions`, `websiteGoal`, `targetAudience`, `seoKeywords`).
  - Maintain the `[REPLACE_WITH_*]` convention for items the brief cannot answer (`[REPLACE_WITH_TESTIMONIAL_1]`).
- **`contentSource in { "client-provided", "copywriter", "migrated-from-existing" }`** — do **not** generate body copy. Leave the seed's TODO markers in place and append a `todo` entry per empty section: `{ id: "content-<slug>-<section>", phase: "build", category: "content", summary: "Awaiting client copy for …" }`.

Either way, resolve every structural `[REPLACE_WITH_*]` token whose value is derivable from the brief:

| Token | Source |
| --- | --- |
| `[REPLACE_WITH_BUSINESS_NAME]` | `brief.businessName` |
| `[REPLACE_WITH_TAGLINE]` | brief tagline (derive from `websiteGoal` if absent) |
| `[REPLACE_WITH_CITY]` / `[REPLACE_WITH_REGION]` | `brief.serviceArea.regions[0]` parse |
| `[REPLACE_WITH_EMAIL]` | `brief.contact.email` (if present on integrations) or the support address |
| `[REPLACE_WITH_PHONE]` | brief contact |
| `[REPLACE_WITH_STREET]`, `[REPLACE_WITH_POSTAL]` | brief address if provided; otherwise leave and add todo |
| `[REPLACE_WITH_SITE_URL]` | `hostingPlan.domain` if plan knows it; otherwise leave for `deploy-preview` |
| `[REPLACE_WITH_LEGAL_NAME]` | brief `legalName` or `businessName` fallback |
| `[REPLACE_WITH_FOUNDING_YEAR]`, `[REPLACE_WITH_AUDIENCE]`, `[REPLACE_WITH_OUTCOME]` | brief fields |

After this pass, run a final grep for `[REPLACE_WITH_` across the project. Every remaining match becomes a `todo` item with `phase: "build"`, `category: "content"`, and a clear `summary` explaining what data the token still needs.

### 7 — Legal pages

For each `brief.legalPages[]`, scaffold real content from [`content-seo-standards`](../content-seo-standards/SKILL.md) + [`security-baseline`](../security-baseline/SKILL.md):

- **privacy-policy** — a jurisdiction-neutral baseline listing what data is collected (contact form → name/email/message), the host platform the data flows through, cookie categories with consent mechanisms, and a rights summary. Mark the policy with `Last updated: <YYYY-MM-DD>` and cite the need for a legal review before publish.
- **terms-of-service** — baseline acceptance/use/liability/governing-law sections. Leave `governing-law` as a `[REPLACE_WITH_JURISDICTION]` todo if the brief did not answer.
- **cookie-policy / accessibility-statement** — only if listed in `brief.legalPages`.

Every legal page ends with a visible "This document is auto-generated from a template; a qualified attorney must review before public launch." note. Do not hide it.

### 8 — Motion and interactive elements

- Set `<html data-motion-level="...">` (or the starter's equivalent) from `motionLevel`. The starter's CSS already honours it — do not rewrite the animations.
- For every entry in `brief.interactiveElements[]`, enable the corresponding component or attribute the starter ships (`hover-effects`, `scroll-animations`, `parallax`, `lightbox`, `sticky-nav`, `dark-mode-toggle`). If a requested element is not in the starter and would require a new dependency, do **not** install anything — add a `todo` item so the user can decide later.
- Always honour `prefers-reduced-motion` — no element ever animates when that media query matches.

### 9 — Re-render artifacts

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest --project <site-dir>
```

This re-emits `site-manifest.json`, `content-seed.json`, `design-tokens.json`, and `build-status.md` from the now-edited site profile + tokens. Exit `0` expected; anything else → stop and report.

### 10 — Smoke check (optional)

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check --project <site-dir>
```

Exit `0` → proceed. Exit `1` → report the failing checks (likely an unparseable JSON or leftover `[REPLACE_WITH_*]`) and fix inline before step 11. Do not proceed with a red smoke.

### 11 — Build-time validation (only if the user has dependencies installed)

Do not run `pnpm install` from this skill. If the project has `node_modules/`, optionally run:

```bash
pnpm -C <site-dir> check
pnpm -C <site-dir> build
```

Surface any failure verbatim. Do not autofix TypeScript or Svelte errors blindly — stop and ask the user how they want to proceed. If `node_modules/` is absent, skip these and note it in the report.

### 12 — Update marker + report

1. Read `marker`, update:
   - `workflowStatus.build` → `"complete"` when every step above succeeded; otherwise `"failed"` with the failing step captured in a history entry.
   - `todo[]` — drop items this skill resolved; append new items raised above (each with stable `id`).
   - `history[]` — append `{ at: ISO, event: "build-site:complete", by: "build-site skill", notes: "<n> pages, <k> sections, <m> todos resolved" }`.
   - `updatedAt` → now.
2. Write the marker.
3. Print to the user:
   - One-line status: archetype, starter, pages implemented, sections rendered.
   - Todos remaining — counts grouped by `category` (content, brand, asset, integration).
   - Any build-time errors/warnings from step 11.
   - Next step:

     > Next: `/website-factory:add-cms <site-dir>` (skip if archetype is `brochure`)
     > Then: `/website-factory:qa-site <site-dir>`

## Do-nots

- **Do not** run `pnpm install`. Install is the user's decision; some starters are large.
- **Do not** add new npm dependencies. The starter's lockfile is canonical. If a feature demands a new dep, add a todo entry and stop.
- **Do not** write CMS code. No Sanity schemas, no Supabase migrations, no adapter edits. `/website-factory:add-cms` owns that surface.
- **Do not** invent data the brief does not supply — testimonial quotes, specific prices, team member bios. Emit a `[REPLACE_WITH_*]` token or a todo instead.
- **Do not** ship lorem ipsum, `TODO` strings, or empty-href placeholders in the final state. Every unresolved item is either a `[REPLACE_WITH_*]` token or a marker todo — never both, never hidden.
- **Do not** alter `workflowStatus.cms`, `qa`, or `deploy`. Each skill owns its own status write.
- **Do not** edit files outside `<site-dir>`. In particular, never touch `sites/<client-slug>/site-brief.json` or `site-plan.json` — those are inputs.
- **Do not** drop the starter's scripts from `package.json`. Keep `dev`, `build`, `preview`, `check` intact; only `name` was safe to customize.
- **Do not** overwrite the user's manual edits. Before writing a file, read it and diff; if an edit conflicts with the current state, surface the conflict and ask.

## Checklist and reference

- [`reference.md`](reference.md) — per-starter build map (route conventions, section component list, customization-contract paths, feature flag wiring).
- [`checklist.md`](checklist.md) — the pre-handoff gate this skill runs before marking the build complete.

## Related

- [`../scaffold-site/SKILL.md`](../scaffold-site/SKILL.md) — upstream; produces the marker + artifacts this skill reads.
- [`../add-cms/SKILL.md`](../add-cms/SKILL.md) — next phase for `editable_brochure` / `app_lite`.
- [`../qa-site/SKILL.md`](../qa-site/SKILL.md) — QA gate after build (and CMS when applicable).
- [`../brand-system-rules/SKILL.md`](../brand-system-rules/SKILL.md), [`../content-seo-standards/SKILL.md`](../content-seo-standards/SKILL.md), [`../security-baseline/SKILL.md`](../security-baseline/SKILL.md) — reference rules this skill applies.
- [`../../starters/astro-brochure/starter.json`](../../starters/astro-brochure/starter.json), [`../../starters/astro-sanity/starter.json`](../../starters/astro-sanity/starter.json), [`../../starters/sveltekit-business/starter.json`](../../starters/sveltekit-business/starter.json) — customization contracts per starter.
