# website-factory roadmap

Phase-by-phase plan for turning the current scaffold into a fully functional agency website-production plugin. Each phase lists its **goal**, **inputs**, **outputs**, and **components to build**. Phases are ordered by dependency — later phases read upstream artifacts.

Status legend: 🟢 shipped · 🟡 in progress · ⚪ not started

---

## Phase 0 — Scaffold 🟢

Initial plugin skeleton, directory layout, manifest, dev harness, docs.

**Done:** `0.1.0-alpha.1` (2026-04-19).

---

## Phase 1 — Intake ⚪

**Goal:** Turn an unstructured client conversation into a typed, reviewable brief.

**Inputs:** Free-form client input (conversation, discovery doc, email thread).

**Outputs:** `brief.json` matching [`schemas/site-brief.schema.json`](schemas/site-brief.schema.json). See [`docs/site-brief.md`](docs/site-brief.md) for field reference.

**Components:**
- 🟢 `schemas/site-brief.schema.json` — draft-07 schema with required + optional fields, enums, and nested object shapes.
- 🟢 `templates/site-brief.template.json` — blank template with every field stubbed, safe to copy.
- 🟢 `docs/site-brief.md` — human reference for required vs optional, defaults, and enum values.
- 🟢 Example briefs in `examples/briefs/` (`music-venue.json`, `realtor.json`).
- 🟢 Test fixtures in `tests/fixtures/` (`brief-valid.json`, `brief-invalid.json`).
- ⚪ `skills/intake-client.md` — runs structured discovery.
- ⚪ `skills/intake-review.md` — validates and shows gaps in an existing brief.
- ⚪ `agents/intake-validator.md` — cross-checks brief for contradictions / missing required fields.
- ⚪ `scripts/validate-brief.mjs` — zero-dep JSON Schema subset validator used by skills.
- ⚪ `templates/kickoff-email.md`, `templates/intake-questionnaire.md`.

**Exit criteria:** A completed `brief.json` that schema-validates.

---

## Phase 2 — Planning ⚪

**Goal:** Turn the brief into a concrete plan: sitemap, content model, stack pick, milestone timeline.

**Inputs:** `brief.json` matching [`schemas/site-brief.schema.json`](schemas/site-brief.schema.json).

**Outputs:** `plan.json` matching [`schemas/site-plan.schema.json`](schemas/site-plan.schema.json).

**Components:**
- 🟢 `schemas/site-plan.schema.json` — draft-07 schema for the plan artifact.
- ⚪ `skills/draft-plan.md` — produces the first plan from the brief.
- ⚪ `skills/plan-review.md` — runs a plan critique.
- ⚪ `agents/stack-recommender.md` — picks a starter kit given constraints.
- ⚪ `agents/sitemap-designer.md`.
- ⚪ `templates/sow.md`, `templates/timeline.md`.

**Exit criteria:** An approved `plan.json` that names a concrete starter kit.

---

## Phase 3 — Starter kits ⚪

**Goal:** Ship opinionated, ready-to-scaffold project templates.

**Inputs:** `plan.json` (for starter selection).

**Outputs:** Populated `starters/` subdirectories + `scaffold-site` skill that copies one into the client workspace.

**Components:**
- `starters/nextjs-sanity/` — Next.js + Sanity CMS.
- `starters/astro-contentful/` — Astro + Contentful.
- `starters/nextjs-headless-wp/` — Next.js + headless WordPress.
- (Others as demand dictates.)
- `skills/scaffold-site.md` — reads plan, copies starter, initializes git.
- `bin/copy-starter.mjs` — built-in-only starter copy utility.
- `schemas/starter-manifest.schema.json` — per-starter metadata (name, description, required env, default commands).

**Exit criteria:** `scaffold-site` produces a working repo from any starter.

---

## Phase 4 — Build orchestration ⚪

**Goal:** Initialize the scaffolded repo: install deps, set env, first dev run, first commit.

**Inputs:** Scaffolded repo + `plan.json`.

**Outputs:** Repo with installed dependencies, initialized env, green dev build, first commit.

**Components:**
- `skills/build-init.md`.
- `skills/build-verify.md` — sanity-checks build output.
- `hooks/pre-deploy-gate.*` — blocks downstream phases until build verifies.
- `bin/run-package-manager.mjs` — wraps `npm`/`pnpm`/`yarn`/`bun` via `child_process`.
- `config/build-defaults.json`.

**Exit criteria:** A scaffolded site that builds and dev-runs locally on first try.

---

## Phase 5 — CMS / data ⚪

**Goal:** Wire the chosen CMS, deploy content model, seed content, enable previews.

**Inputs:** Scaffolded repo + `plan.json` content model section.

**Outputs:** Deployed content model in the chosen CMS + seeded content + preview wiring.

**Components:**
- `schemas/content-model.schema.json`.
- `skills/wire-cms.md`.
- `skills/seed-content.md`.
- `agents/content-model-migrator.md`.
- First real MCP server wiring considered here (CMS API) — still optional.

**Exit criteria:** Editor can open the CMS and see a working, seeded model tied to the scaffolded repo.

---

## Phase 6 — QA ⚪

**Goal:** Run accessibility, performance, link, and visual regression checks against a preview build.

**Inputs:** Preview deployment URL.

**Outputs:** `qa-report.json` matching `schemas/qa-report.schema.json`.

**Components:**
- `schemas/qa-report.schema.json`.
- `skills/qa-run.md`.
- `skills/qa-report.md`.
- `agents/a11y-auditor.md`, `agents/perf-auditor.md`, `agents/link-checker.md`.
- `config/qa-thresholds.json` — agency-wide pass bars.

**Exit criteria:** A QA report that either passes all gates or lists concrete remediation items.

---

## Phase 7 — Deployment ⚪

**Goal:** Promote from preview → staging → production with explicit gates driven by `default_publish_mode`.

**Inputs:** Passing `qa-report.json` + `plan.json`.

**Outputs:** Live preview/staging/prod URLs + a deployment record.

**Components:**
- `skills/deploy-preview.md`, `skills/deploy-promote.md`.
- `hooks/deploy-gate.*` — reads QA report, enforces promotion rules.
- `config/deploy-gates.json`.
- Hosting-provider MCP wiring decided here.

**Exit criteria:** Repeatable promotion flow with no manual "click around the dashboard" step.

---

## Phase 8 — Marketplace packaging ⚪

**Goal:** Ship `website-factory` as a distributable plugin.

**Inputs:** A working plugin from phases 1–7.

**Outputs:** Tagged release, packaged artifact, install instructions, listing copy.

**Components:**
- `scripts/package-release.mjs`.
- Release checklist in `templates/launch-checklist.md`.
- Final `docs/` polish.
- Example runs in `examples/` referenced from listing copy.

**Exit criteria:** A clean install on a fresh Claude Code works end-to-end from intake to deployed site.

---

## Cross-cutting concerns (every phase)

- **Zero runtime npm install** — `bin/` and `scripts/` stay on Node built-ins.
- **Schema-first seams** — changes between phases go through `schemas/`.
- **Tests in `tests/`** — each skill that writes an artifact gets a schema-conformance test.
- **MCP servers added only when a phase genuinely needs one**, not speculatively.
