---
name: plan-site
description: Turn a validated site-brief into the full planning bundle — site-plan.json, site-map.md, content-model.json, design-tokens.json, and implementation-backlog.md — without scaffolding any code. Runs validate-brief, picks the production archetype via select-archetype, then composes the five artifacts using the reference skills under skills/*. Surfaces refusal rules and open questions the user must resolve before build.
argument-hint: [path]
disable-model-invocation: true
allowed-tools: Read, Write, Bash(mkdir:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/validate-brief.mjs:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/select-archetype.mjs:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-select-archetype:*)
---

# plan-site

User-invocable: `/website-factory:plan-site [path]`.

Produces a complete plan for a client site **without generating any code**. Ends with five artifacts the scaffolder, CMS, QA, and deployment phases will read later.

**Do not scaffold.** No `starters/` copy, no package install, no git init. Planning is read-only outside `sites/<client-slug>/`.

## Inputs

| Source | What |
| --- | --- |
| Argument | `[path]` — path to a `site-brief.json`. Optional; default to the most recently-modified `sites/*/site-brief.json`. |
| Schemas | [`../../schemas/site-brief.schema.json`](../../schemas/site-brief.schema.json) and [`../../schemas/site-plan.schema.json`](../../schemas/site-plan.schema.json). |
| Configs | [`../../config/archetypes.json`](../../config/archetypes.json), [`../../config/stack-policies.json`](../../config/stack-policies.json), [`../../config/feature-matrix.json`](../../config/feature-matrix.json). |
| Reference skills | [`archetype-selection`](../archetype-selection/SKILL.md), [`brand-system-rules`](../brand-system-rules/SKILL.md), [`content-seo-standards`](../content-seo-standards/SKILL.md), [`cms-decision-rules`](../cms-decision-rules/SKILL.md), [`qa-standards`](../qa-standards/SKILL.md), [`security-baseline`](../security-baseline/SKILL.md). |

## Outputs

Written to `sites/<client-slug>/`:

| File | Contract | Purpose |
| --- | --- | --- |
| `site-plan.json` | `schemas/site-plan.schema.json` | Canonical plan. Consumed by scaffold/CMS/QA/deploy phases. |
| `site-map.md` | Human-readable markdown tree. | Review artifact for the client. |
| `content-model.json` | `site-plan.contentModel` carved out. | Input to `wire-cms`. Empty array if `cmsMode.provider = "none"`. |
| `design-tokens.json` | `site-plan.designTokens` carved out. | Input to `scaffold-site` and `brand-system-rules` QA re-check. |
| `implementation-backlog.md` | Ordered task list per phase. | Review artifact; becomes the PR description template later. |

`site-plan.json` is the source of truth — the other four are derived views. If they ever disagree, the JSON wins.

## Steps

### 1 — Resolve brief path

1. If `$1` is given, resolve it.
2. If not, default to the most recently-modified `sites/*/site-brief.json`. If none exists, stop and point at `/website-factory:init-client-brief`.
3. Remember the brief's directory — plan artifacts go next to it.

### 2 — Validate the brief

Run:

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief <brief-path>
```

- Exit `0` — proceed.
- Exit `1` — stop. Print the validator's errors. Tell the user to run `/website-factory:validate-brief <brief-path>` (optionally with `--fix`) before planning.
- Exit `2` — stop. Report the load error.

Never plan on top of an invalid brief.

### 3 — Select the production archetype

Run:

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-select-archetype <brief-path> --json
```

Parse the JSON output. Capture `archetype`, `rule`, `starter`, `stack`, and `refusals[]`.

- Exit `0` — proceed with the picked archetype.
- Exit `1` — blocked. Surface the active refusal(s) to the user. Offer, in one message:
  - What the block is and why (quote the refusal `id` and `message`).
  - What the user can do — typically change the brief (preferred) or re-run this skill with `--override <rule-id>` forwarded to `select-archetype` (escape hatch). Never override silently; record every override in `site-plan.risks[]` with severity `high`.
  - Stop here if the user has not approved an override.

Every decision must be traceable back to a rule id (`ac-*`, `rr-*`, `fc-*`) — stamp those into the plan.

### 4 — Compose the plan

Work in memory first; write files in step 5. The reference skills encode the rules — do not re-derive.

#### 4a — `site-plan.json` skeleton

Seed from the brief + archetype output:

- `planVersion` = `"1.0.0"`.
- `projectSlug` = `brief.clientSlug` (kebab-case, already normalized).
- `briefRef` = `{ path: "<brief-path relative to projectSlug dir>", briefVersion: brief.briefVersion }`.
- `createdAt` = ISO-8601 now.
- `archetype` = **business vertical** (music-venue / realtor / portfolio / …). Infer from `brief.businessDescription` + `brief.requiredFeatures` + `brief.primaryCTA.kind`. This is **not** the production archetype (which is `chosenStarter`).
- `chosenStarter` = `select-archetype.starter`.
- `chosenStack` = the `stack` block from `select-archetype` verbatim, plus `notableLibraries` (derived per archetype; see `archetypes.json`).
- `cmsMode` = per [`cms-decision-rules`](../cms-decision-rules/SKILL.md):
  - `brochure` → `{ provider: "none", studioLocation: "not-applicable" }`.
  - `editable_brochure` → `{ provider: "sanity", studioLocation: "embedded", previewEnabled: true }`.
  - `app_lite` → provider follows `brief.cmsPreference`; default `sanity` if the brief asked for any CMS, `none` otherwise. `studioLocation: "embedded"` if sanity.
- `hostingPlan` = `{ platform: brief.hostingPlatform if not no-preference else archetypes[chosenStarter].hostingDefault, envVars: [] }`. Add env vars required by the archetype's data/auth/payment providers (e.g. `SANITY_PROJECT_ID`, `SUPABASE_URL`, `STRIPE_WEBHOOK_SECRET`).

#### 4b — `sitemap` and `routes`

From `brief.pagesRequired`:

- Build `sitemap` as a flat tree (depth 1) of `{ title, path }` nodes. Nest children only if the user named sub-pages in `notes` or `contentSectionsPerPage`.
- Build `routes` — one entry per page. Use template name conventions the starter exposes: `home`, `page`, `list`, `detail`, `contact`. Dynamic routes (`/shows/[slug]`, `/listings/[slug]`) get `dynamic: true`, `params: ["slug"]`, `contentType: "<content-type-slug>"`.
- Assign `sitemapPriority` — `1.0` for home, `0.8` for primary nav pages, `0.6` for secondary, `0.3` for legal.
- Enforce content-seo-standards: every route has a non-empty `title`. Metadata titles/descriptions/canonicals are set when the starter generates pages; do not duplicate them here.

#### 4c — `sectionMap`

For each route, copy the ordered section list from `brief.contentSectionsPerPage[slug]` if present; otherwise seed from archetype defaults (home: `hero`, `intro`, `featured-<listing|shows|posts>`, `primary-cta`; about: `story`, `team`; contact: `form`, `location`).

Each entry gets a stable `id` of the form `<route>-<type>-<n>`.

#### 4d — `contentModel`

- `brochure` → `[]`.
- `editable_brochure` → Sanity content types per [`cms-decision-rules`](../cms-decision-rules/SKILL.md). Always include a `page` singleton and anything the brief's `requiredFeatures` imply (`events-calendar` → `event` type, `blog` → `post` + `author`, `gallery` → `imageAsset`).
- `app_lite` → split cleanly:
  - Sanity (if `cmsMode.provider = "sanity"`) — marketing content only (`page`, `post`).
  - Supabase tables — runtime data. Do **not** write SQL here; add an item to `implementation-backlog.md` instead. The JSON only describes the content-model shape.

Field shapes follow `schemas/site-plan.schema.json` enum for `type`.

#### 4e — `designTokens`

Apply [`brand-system-rules`](../brand-system-rules/SKILL.md) in full:

1. Required anchors (`primary`, `background`, `text`) — fill if missing.
2. `accent`, `muted`, `border` — always derive.
3. `typography.heading` / `typography.body` / `typography.scale` — from `brief.typographyPreferences` + `brief.designStyle` fallback table in `brand-system-rules/reference.md`.
4. `spacing`, `radii`, `shadows` — archetype-keyed defaults unless the brief overrides.
5. Every color is a concrete 6-digit hex. No CSS keywords, no HSL. Verify `text`/`background` ≥ 4.5:1 and `accent`/`background` ≥ 3:1. If a contrast check fails, surface via `openQuestions[]`, do not silently ship a failing pair.

#### 4f — `featureFlags`

One boolean per entry in `brief.requiredFeatures`. Set `true` only when the chosen archetype's `allowedFeatures` (in `config/archetypes.json`) includes it. When `false`, add an `openQuestions[]` entry explaining why (cite the archetype and the matrix cell).

#### 4g — `qaChecklist` and `deploymentChecklist`

Pull from [`qa-standards`](../qa-standards/SKILL.md). At minimum:

- `qa-a11y-axe-critical` — no critical axe violations.
- `qa-perf-lhci-<archetype>` — Lighthouse perf threshold per archetype (brochure ≥ 95, editable_brochure ≥ 90, app_lite ≥ 85).
- `qa-seo-meta-complete` — every route has title + description + canonical.
- `qa-links-no-broken` — no 404 or 5xx on crawl.
- `qa-content-placeholder-check` — no lorem-ipsum, no `TODO`, no TBD strings shipped.

Deployment checklist (minimum):
- `deploy-preview-url` — preview build boots.
- `deploy-envs-bound` — every `hostingPlan.envVars[].name` exists in the platform.
- `deploy-security-headers` — CSP and HSTS per [`security-baseline`](../security-baseline/SKILL.md).
- `deploy-production-gate` — QA report passes all `required: true` items.

#### 4h — `risks` and `openQuestions`

- Every `warn`-severity refusal from `select-archetype` → `openQuestions[]` with `blocking: false`, `phase: "planning"`.
- Every overridden `block`-severity refusal → `risks[]` with `severity: "high"`, `owner: "agency"`, mitigation citing the override.
- Contrast failures, missing brand assets (`imagesLogoAvailability.logo.status = "needs-creation"`), CMS provider mismatches → `openQuestions[]`.
- Tight deadlines or unusual integrations → `risks[]`.

### 5 — Write the five artifacts

Create the directory if needed, then write:

```
sites/<client-slug>/
  site-plan.json
  site-map.md
  content-model.json
  design-tokens.json
  implementation-backlog.md
```

Formatting:

- **`site-plan.json`** — pretty JSON (`JSON.stringify(plan, null, 2) + '\n'`). Must validate against `schemas/site-plan.schema.json` before the skill declares success — re-use the same validator pattern as briefs (pass `--schema ${CLAUDE_PLUGIN_ROOT}/schemas/site-plan.schema.json` to `wf-validate-brief`).
- **`site-map.md`** — markdown tree of `sitemap` (indented bullet list), each line `- [Title](/path) — <purpose>`. Include a small "archetype + starter + rule id" header.
- **`content-model.json`** — the `contentModel` field from `site-plan.json`, pretty JSON. Empty array for `brochure`.
- **`design-tokens.json`** — the `designTokens` field, pretty JSON. Include a `"$note"` top-level string: `"Derived from site-brief; consumed by scaffold-site."`.
- **`implementation-backlog.md`** — ordered task list grouped by phase: `Scaffold`, `Brand`, `Content`, `CMS` (if any), `Data & Auth` (if app_lite), `Integrations`, `QA`, `Deployment`. Each item is a one-line imperative (`- [ ] Copy starter <name> into project directory.`) citing the rule id or config field it comes from in parentheses.

### 6 — Report

Print to the user:

1. Archetype picked, rule id, starter name, stack summary.
2. Count of open questions and risks, grouped by severity.
3. Paths to the five artifacts.
4. Next step: "Review `site-map.md` and `implementation-backlog.md`. When ready, the next skill (`scaffold-site`, not yet shipped) will consume `site-plan.json`."

## Do-nots

- **Do not** copy anything from `starters/`. That is `scaffold-site`'s job and that skill does not ship in this phase.
- **Do not** run `npm install`, `pnpm install`, or `git init`.
- **Do not** write to anywhere outside `sites/<client-slug>/`.
- **Do not** invent stack values. If `config/stack-policies.json` does not define a value for the chosen archetype, surface it as a bug — do not guess.
- **Do not** emit placeholder copy (lorem ipsum, TODO) into the plan. Every string is either derived from the brief or drawn from a reference skill's defaults.
- **Do not** silence refusal rules. `rr-*` and `fc-*` with `severity: block` stop the skill unless the user explicitly overrode them upstream.

## Related

- [`../init-client-brief/SKILL.md`](../init-client-brief/SKILL.md) — step 0. Captures the brief this skill reads.
- [`../validate-brief/SKILL.md`](../validate-brief/SKILL.md) — step 1. Ensures the brief is contract-clean before planning.
- [`../archetype-selection/SKILL.md`](../archetype-selection/SKILL.md), [`../brand-system-rules/SKILL.md`](../brand-system-rules/SKILL.md), [`../cms-decision-rules/SKILL.md`](../cms-decision-rules/SKILL.md), [`../content-seo-standards/SKILL.md`](../content-seo-standards/SKILL.md), [`../qa-standards/SKILL.md`](../qa-standards/SKILL.md), [`../security-baseline/SKILL.md`](../security-baseline/SKILL.md) — the reference skills this skill pulls rules from.
- [`../../scripts/select-archetype.mjs`](../../scripts/select-archetype.mjs) — the decision engine.
