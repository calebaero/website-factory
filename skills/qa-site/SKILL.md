---
name: qa-site
description: Run the QA gate on a built site. Executes available code checks (smoke-check, type-check, build), then performs a Claude-based review of accessibility, content hierarchy, SEO, and conversion paths against qa-standards and security-baseline. Writes qa-report.md (findings with severity + rule ids) and fix-list.md (actionable work to unblock deploy). Refuses to sign off on any critical finding.
argument-hint: [site-dir]
disable-model-invocation: true
allowed-tools: Read, Write, Edit, Glob, Grep, Bash(mkdir:*), Bash(ls:*), Bash(cat:*), Bash(pnpm -C:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/render-manifest.mjs:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/smoke-check.mjs:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check:*)
---

# qa-site

User-invocable: `/website-factory:qa-site [site-dir]`.

Runs the QA gate on a scaffolded + built site. The skill has two halves:

1. **Mechanical checks.** Re-run `wf-smoke-check`. If `node_modules/` is installed, run `pnpm check` and `pnpm build`. Collect errors/warnings verbatim.
2. **Claude-based review.** Read the site tree, rendered artifacts, and plan; produce findings for accessibility, content hierarchy, SEO, and conversion paths per [`../qa-standards/SKILL.md`](../qa-standards/SKILL.md) and [`../security-baseline/SKILL.md`](../security-baseline/SKILL.md).

Output two artifacts at the project root: `qa-report.md` (full findings) and `fix-list.md` (actionable work, ordered by what unblocks deploy). Update `workflowStatus.qa` to reflect the gate.

**Do not install dependencies.** **Do not start a dev server or Lighthouse runner.** Runtime Lighthouse/axe sweeps are out of scope for this skill — they happen in a later agent. This skill is the static-review gate.

**Do not edit source files.** QA reads. The fix list exists so `build-site` or a human implements the fix in a later turn.

## Inputs

| Source | What |
| --- | --- |
| Argument | `[site-dir]` — path to a built project (marker present, `workflowStatus.build = "complete"`). Optional; default to the most recently-updated project under the workspace root. |
| Marker | `<site-dir>/.website-factory-project.json` — archetype, workflow status, todos. |
| Artifacts | `site-manifest.json`, `content-seed.json`, `design-tokens.json`, `build-status.md`. |
| Plan | `sites/<slug>/site-plan.json` if present — `qaChecklist`, `security`, `hostingPlan`, `routes`. Authoritative when present. |
| Brief | `marker.briefPath` — `seoKeywords`, `legalPages`, `animationLevel`, `interactiveElements`. |
| Reference skills | [`qa-standards`](../qa-standards/SKILL.md) — thresholds, rule ids, severity model, `qa-report.json` schema. [`content-seo-standards`](../content-seo-standards/SKILL.md) — per-page SEO rules. [`security-baseline`](../security-baseline/SKILL.md) — headers, CSP, secrets, forms. [`brand-system-rules`](../brand-system-rules/SKILL.md) — contrast thresholds. |

## Outputs

Written into `<site-dir>`:

| File | Purpose |
| --- | --- |
| `qa-report.md` | Human-readable findings grouped by severity (critical / high / medium / low), each with rule id, category, route, message, suggestion. Includes a summary table and the mechanical-check transcript. |
| `qa-report.json` | Machine-readable version matching [`../qa-standards/SKILL.md#qa-reportjson-schema`](../qa-standards/SKILL.md#qa-reportjson-schema). The markdown is derived from this. |
| `fix-list.md` | Ordered action list — one bullet per finding that blocks or is worth fixing, grouped by where the fix happens (`build-site`, `add-cms`, `deploy-preview`, external assets). Each item cites the qa-report finding id. |
| Marker | `workflowStatus.qa` → `"pass"` / `"pass-with-warnings"` / `"fail"` (mirrors `qa-report.summary.status`). History entry appended. Todo entries for every finding ≥ `medium` severity. |

## Steps

### 1 — Load state

1. Resolve site-dir. Stop if marker missing or `markerVersion !== "1.0.0"`.
2. Require `workflowStatus.build = "complete"`. If `cms` is required by the archetype (editable_brochure or app_lite), require `workflowStatus.cms in { "complete", "needs-credentials", "skipped" }` — `"needs-credentials"` counts as complete for QA, but surfaces as a `high` finding of its own because deploy cannot proceed without credentials.
3. Read marker, site-manifest, content-seed, design-tokens.
4. Load plan from `sites/<marker.projectSlug>/site-plan.json` if it exists; treat its `qaChecklist[]` as the list to enforce in addition to the defaults from [`../qa-standards/SKILL.md`](../qa-standards/SKILL.md).
5. Load brief from `marker.briefPath`.

### 2 — Mechanical checks

Record every outcome with status `pass` / `warn` / `fail` and the relevant rule id.

1. **`${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check --project <site-dir>`** — expect exit `0`. Any `fail` here becomes a finding at `critical` (marker.present) or `high` (render artifacts) severity with rule `qa-smoke-<id>`.
2. **Token sweep.** `Grep` the project tree (excluding `node_modules/`, `.git/`, `.env*`, `sanity/seed/`) for `REPLACE_WITH_`, `TODO:`, `TBD`, `lorem ipsum`, `lorum ipsum`. Each match:
   - `[REPLACE_WITH_*]` in a rendered content file → `high`, rule `qa-content-placeholder-check`.
   - Literal `TODO:` or `TBD` in shipped content → `high`, same rule.
   - `lorem ipsum` → `critical`, same rule. Lorem is never OK in a deliverable.
3. **Secret sweep.** Grep for `sk_live_`, `sk_test_`, `rk_live_`, `rk_test_`, Supabase service-role patterns (`eyJ…` JWTs outside `.env.example`), Stripe webhook secrets outside `.env.example`. Every hit → `critical`, rule `qa-secret-exposed`.
4. **`pnpm -C <site-dir> check`** — only if `node_modules/` is present. Warnings are `medium`; errors are `high`. Rule `qa-tsc-error` or `qa-lint-error` per tool.
5. **`pnpm -C <site-dir> build`** — only if `node_modules/` is present. Exit non-zero → `critical`, rule `qa-build-error`. Deprecation warnings in output → `medium`, same rule.
6. **`.gitignore` audit.** `.env`, `.env.local`, `.env.*.local`, `*.pem`, `*.key` must each be present. Missing → `high`, rule `qa-gitignore-secrets`.
7. **Dependency audit (informational).** If `pnpm-lock.yaml` present and `node_modules/` installed, `pnpm -C <site-dir> audit --prod --json` (capture JSON). `high` / `critical` advisories → finding at matching severity, rule `qa-dep-audit`. This is skipped when `node_modules/` is absent; the skill notes "dep-audit skipped" in the transcript.

Skip any mechanical check whose prerequisite is missing; record the skip explicitly in the report so humans know coverage was partial.

### 3 — Claude review: accessibility

For every route file in the project, and for the shared layout / head:

- **Landmark structure.** Exactly one `<main>`; exactly one `<header>`; exactly one `<footer>`. Rule `qa-a11y-landmark`.
- **Heading hierarchy.** Exactly one `<h1>` per page. No skipped levels. `qa-heading-multiple-h1`, `qa-heading-skip-level`.
- **Form labels.** Every `<input>`, `<textarea>`, `<select>` in a rendered form has a label or `aria-label`. `qa-form-label-missing`.
- **Button / link names.** No icon-only `<button>` or `<a>` without a text or `aria-label`. `qa-a11y-button-name`.
- **Image alt text.** Every `<img>` has an `alt` attribute. Decorative imagery uses `alt=""`; meaningful imagery uses descriptive text. Alt text does not start with "image of" or "picture of". `qa-image-missing-alt`.
- **Focus indicator.** Global CSS must preserve `:focus-visible` (check the starter's base CSS — it should ship with a visible ring). `qa-a11y-focus-visible`.
- **Motion.** `prefers-reduced-motion: reduce` is honoured in the global CSS. `qa-motion-reduce`.
- **Contrast (static).** Cross-check `design-tokens.json` against [`../brand-system-rules`](../brand-system-rules/SKILL.md) thresholds — text/background ≥ 4.5:1, accent/background ≥ 3:1. `qa-contrast-aa`.

Every failure is a finding with severity per the standard (landmark / label / alt = `high`; contrast fail = `critical`).

### 4 — Claude review: content hierarchy

- **Title and description per route.** Every route has a unique, 45–65-char `<title>` and a 120–160-char description ending in a period. `qa-title-length`, `qa-title-duplicate`, `qa-meta-description-length`, `qa-meta-description-missing`.
- **Canonical URL.** Each route has a `<link rel="canonical">` resolving to the route's absolute URL (or a build-time helper that will). `qa-canonical-missing`, `qa-canonical-resolves`.
- **Open Graph + Twitter.** `og:title`, `og:description`, `og:image`, `og:url`, `og:type`, `twitter:card="summary_large_image"` all present. `qa-og-missing`, `qa-og-image-dims`.
- **Heading flow.** The visible content under each `<h1>` has an `<h2>` ladder that matches the section order in `plan.sectionMap[slug]` or `content-seed.json[slug].sections`. Mismatch → `medium`, rule `qa-content-hierarchy`.
- **CTA reachability.** The brief's `primaryCTA` appears on every page (as hero or footer CTA) where it makes semantic sense. Absent on home → `high`, rule `qa-cta-reachable`.

### 5 — Claude review: SEO

- **Sitemap.** `/robots.txt` references `/sitemap.xml`. Sitemap generator exists (`src/routes/sitemap.xml/+server.ts` on sveltekit-business; an `astro-sitemap` integration on astro-*). `qa-sitemap-mismatch`, `qa-robots-missing`.
- **Structured data.** JSON-LD present per page type: `Organization` on home; `LocalBusiness` if `brief.serviceArea.regions[]`; `FAQPage` on FAQ; `BreadcrumbList` when depth > 1. Matches visible content. `qa-structured-data-invalid`, `qa-structured-data-mismatch`.
- **Keywords.** Every `brief.seoKeywords[]` appears at least once in content across the site (not stuffed — one well-placed occurrence is enough). Missing keywords → `low` finding `qa-seo-keyword-coverage`, list them.
- **Internal linking.** Every page in nav links back to home somehow (via logo + footer). `qa-internal-nav`.

### 6 — Claude review: conversion paths

- **CTA clarity.** `brief.primaryCTA.label` appears verbatim or close on the page the user would land on. Not buried below the fold on home. `qa-cta-visibility`.
- **Contact path.** If `brief.requiredFeatures` includes `contact-form`, the contact route exists and the form submits to a configured endpoint (or is explicitly marked as todo). `qa-contact-path`.
- **Form friction.** Every form limits fields to what's needed (no "just in case" fields). Flag forms with more than 8 fields as `medium`, rule `qa-form-friction`.
- **Trust signals.** If the brief mentions testimonials or press, the built site renders them (or an explicit empty state + todo). `qa-trust-signals`.
- **Legal reachability.** Privacy + Terms reachable from the footer of every page. `qa-legal-reachable`.
- **Feature flag coverage.** Every `brief.requiredFeatures` entry maps to a rendered component or an explicit todo. Missing → `high`, rule `qa-feature-missing`.

### 7 — Claude review: security (static)

Pull from [`../security-baseline`](../security-baseline/SKILL.md). Verify at rest:

- **`.env.example` present** with every `PUBLIC_*` var the project uses; server-only vars clearly marked. `qa-env-schema`.
- **CSP declaration.** The starter's hosting config (vercel.json / netlify.toml / platform headers) or the runtime adapter sets a CSP. No `'unsafe-inline'` on scripts. Tailwind's preflight `'unsafe-inline'` on styles is tolerated — note it as `low`. `qa-csp-unsafe-inline`.
- **Form anti-spam.** Every rendered form has a honeypot field or rate-limit integration. `qa-form-antispam`.
- **Supabase RLS (app_lite only).** Every migration under `supabase/migrations/` has `ENABLE ROW LEVEL SECURITY` + at least one `CREATE POLICY` per operation. `qa-rls-missing`, `qa-rls-policy-missing`.
- **Stripe webhook verification (app_lite + payments).** `src/routes/api/stripe/webhook/+server.ts` calls a signature verification helper before processing. `qa-webhook-unsigned`.
- **Sanity CORS (editable_brochure).** `notes/cms-sanity-setup.md` (produced by `/website-factory:add-cms`) mentions no `*` in CORS. `qa-sanity-cors-wildcard`.

### 8 — Assemble `qa-report.json`

Structure follows [`../qa-standards/SKILL.md#qa-reportjson-schema`](../qa-standards/SKILL.md#qa-reportjson-schema):

```json
{
  "qaReportVersion": "1.0.0",
  "siteId": "<marker.projectSlug>",
  "archetype": "<marker.productionArchetype>",
  "runAt": "<ISO-now>",
  "summary": { "status": "pass|pass-with-warnings|fail", "criticalCount": N, "highCount": N, "mediumCount": N, "lowCount": N },
  "lighthouse": null,
  "findings": [
    {
      "id": "finding-001",
      "severity": "critical",
      "category": "a11y",
      "rule": "qa-contrast-aa",
      "route": "/",
      "message": "…",
      "suggestion": "…"
    }
  ],
  "screenshots": [],
  "lighthouseReports": [],
  "overrides": []
}
```

- `lighthouse` stays `null` in this skill (a later Lighthouse agent fills it).
- `screenshots` and `lighthouseReports` are empty arrays.
- Finding ids are `finding-001`, `finding-002`, … in insertion order.

### 9 — Decide the summary status

Per [`../qa-standards/SKILL.md#severity-model`](../qa-standards/SKILL.md#severity-model):

- Any `critical` → `fail`. Deploy blocked.
- Any `high` without an explicit override in `qa-report.overrides[]` → `fail`.
- Only `medium` / `low` → `pass-with-warnings`.
- Zero findings of any severity → `pass`.

Record the decision in `summary.status` and mirror to `marker.workflowStatus.qa`.

### 10 — Write `qa-report.md`

Human view. Structure:

```md
# QA Report — {{ projectSlug }}

**Status:** <status emoji-free label>
**Archetype:** <archetype>
**Run at:** <ISO>

## Summary

| Severity | Count |
| --- | --- |
| Critical | N |
| High | N |
| Medium | N |
| Low | N |

## Mechanical checks

<transcript of every check from step 2, with PASS / WARN / FAIL per line>

## Findings

### Critical

- **finding-001** — `qa-contrast-aa` — <route> — <message>
  Suggestion: <suggestion>

(repeat for high / medium / low)

## Skipped checks

<bulleted list of mechanical checks skipped and why (e.g. node_modules not installed)>

## Next step

- If `fail` → `/website-factory:build-site <site-dir>` (or `/website-factory:add-cms` depending on where the fix lives).
- If `pass-with-warnings` → review `fix-list.md`; proceed to `/website-factory:deploy-preview <site-dir>` when comfortable.
- If `pass` → `/website-factory:deploy-preview <site-dir>`.
```

Use plain markdown. No emoji.

### 11 — Write `fix-list.md`

Actionable subset of the findings. Each bullet:

```md
- [ ] <severity> — <rule-id> — <route> — <one-line fix> (owner: <skill or "human">) [<finding-id>]
```

Group by owner:

- **`build-site` fixes.** Content / layout / tokens / SEO / heading issues.
- **`add-cms` fixes.** CMS wiring, migrations, RLS, env-schema drift.
- **`deploy-preview` fixes.** CSP headers, redirects, env binding.
- **Human fixes.** Anything requiring external input (real testimonials, logo creation, attorney review of legal pages).

Every bullet has a checkbox (`- [ ]`). `fix-list.md` is the canonical to-do list the next skill run consumes.

### 12 — Update the marker

1. `workflowStatus.qa` ← `summary.status`.
2. `todo[]` — for every finding with severity `high` or `medium`, append `{ id: "qa-<finding-id>", phase: "qa", category: <finding.category>, summary: <finding.message>, blocking: severity === "critical" || severity === "high" }`. Drop prior qa-* todos that are no longer present.
3. `history[]` ← append `{ at: ISO, event: "qa-site:<status>", by: "qa-site skill", notes: "critical=N high=N medium=N low=N" }`.
4. `updatedAt` ← now.

### 13 — Re-render artifacts and report

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest --project <site-dir>
```

Print to the user:

1. Status line with counts.
2. Paths to `qa-report.md`, `qa-report.json`, `fix-list.md`.
3. If `fail`: list the top three critical/high findings and stop.
4. If `pass-with-warnings`: summary sentence + pointer to `fix-list.md`.
5. If `pass`: one line → `Next: /website-factory:deploy-preview <site-dir>`.

## Override protocol

An agency reviewer may override a specific `high` finding by adding to `qa-report.overrides[]` before the next run. Structure per [`../qa-standards/SKILL.md#override-protocol`](../qa-standards/SKILL.md#override-protocol). Overrides never clear `critical` findings.

The skill reads `qa-report.overrides[]` from the **previous** `qa-report.json` if it exists and carries forward approved overrides. A re-run that produces the same `findingId` with the same `rule` respects the existing override.

## Do-nots

- **Do not** install dependencies, run Lighthouse, or start a browser. Runtime probes live in a later agent.
- **Do not** edit source files. Fixes go to the fix list.
- **Do not** invent rule ids. Use only the ids defined in [`../qa-standards/SKILL.md#rule-ids`](../qa-standards/SKILL.md#rule-ids) + the security-baseline rules. New categories must land in qa-standards first.
- **Do not** override `critical` findings. Critical means the site is broken or unsafe; fix, don't override.
- **Do not** mark `workflowStatus.qa = "pass"` when any check was skipped due to missing `node_modules/`. Use `"pass-with-warnings"` and list the skipped coverage in the report.
- **Do not** rewrite `qa-report.md` by hand outside this skill — regenerate from `qa-report.json`.
- **Do not** touch `workflowStatus.build`, `cms`, or `deploy`. QA only writes `workflowStatus.qa`.

## Checklist and templates

- [`checklist.md`](checklist.md) — the pre-handoff gate.
- [`qa-report.template.md`](qa-report.template.md) — the exact markdown template step 10 renders.
- [`fix-list.template.md`](fix-list.template.md) — the exact markdown template step 11 renders.

## Related

- [`../qa-standards/SKILL.md`](../qa-standards/SKILL.md) — thresholds, rule ids, severity model, report schema.
- [`../security-baseline/SKILL.md`](../security-baseline/SKILL.md) — security findings.
- [`../content-seo-standards/SKILL.md`](../content-seo-standards/SKILL.md) — per-page SEO rules.
- [`../brand-system-rules/SKILL.md`](../brand-system-rules/SKILL.md) — contrast rules.
- [`../build-site/SKILL.md`](../build-site/SKILL.md), [`../add-cms/SKILL.md`](../add-cms/SKILL.md) — upstream owners that receive fixes.
- [`../deploy-preview/SKILL.md`](../deploy-preview/SKILL.md) — next phase once QA passes.
