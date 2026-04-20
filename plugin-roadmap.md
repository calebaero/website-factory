# website-factory roadmap

Phase-by-phase plan for turning an agency's website-production playbook into a Claude Code plugin. Each phase lists its **goal**, **inputs**, **outputs**, and the concrete **components that shipped**. Phases are ordered by dependency — later phases read upstream artifacts.

Status legend: 🟢 shipped · 🟡 in progress · ⚪ not started

---

## Phase 0 — Scaffold 🟢

Initial plugin skeleton, directory layout, manifest, dev harness, docs.

**Done:** `0.1.0-alpha.1` (2026-04-19).

---

## Phase 1 — Intake 🟢

**Goal:** Turn an unstructured client conversation into a typed, reviewable brief.

**Inputs:** Free-form client input (conversation, discovery doc, email thread).

**Outputs:** `sites/<slug>/site-brief.json` matching [`schemas/site-brief.schema.json`](schemas/site-brief.schema.json). See [`docs/site-brief.md`](docs/site-brief.md) for field reference.

**Components:**
- 🟢 [`schemas/site-brief.schema.json`](schemas/site-brief.schema.json) — draft-07 schema with required + optional fields, enums, and nested object shapes.
- 🟢 [`templates/site-brief.template.json`](templates/site-brief.template.json) — blank template with every field stubbed, safe to copy.
- 🟢 [`docs/site-brief.md`](docs/site-brief.md) — human reference for required vs optional, defaults, and enum values.
- 🟢 Example briefs in [`examples/briefs/`](examples/briefs/) (`music-venue.json`, `realtor.json`).
- 🟢 Test fixtures in [`tests/fixtures/`](tests/fixtures/) (`brief-valid.json`, `brief-invalid.json`, `brief-unsupported-stack.json`).
- 🟢 [`skills/init-client-brief`](skills/init-client-brief/SKILL.md) — runs structured discovery and writes the brief.
- 🟢 [`skills/validate-brief`](skills/validate-brief/SKILL.md) — validates an existing brief, reports gaps, offers `--fix` for safe auto-corrections.
- 🟢 [`scripts/validate-brief.mjs`](scripts/validate-brief.mjs) — zero-dep JSON Schema subset validator used by the skill.

**Exit criteria:** A completed `site-brief.json` that schema-validates. ✅

---

## Phase 2 — Planning 🟢

**Goal:** Turn the brief into a concrete plan: archetype pick, sitemap, content model, design tokens, implementation backlog.

**Inputs:** `site-brief.json` matching [`schemas/site-brief.schema.json`](schemas/site-brief.schema.json).

**Outputs:** Five artifacts under `sites/<slug>/`:
- `site-plan.json` matching [`schemas/site-plan.schema.json`](schemas/site-plan.schema.json).
- `site-map.md` — human-readable route tree.
- `content-model.json` — content types + fields per archetype.
- `design-tokens.json` — color, type, spacing scale.
- `implementation-backlog.md` — ordered build tasks.

**Components:**
- 🟢 [`schemas/site-plan.schema.json`](schemas/site-plan.schema.json).
- 🟢 [`skills/plan-site`](skills/plan-site/SKILL.md) — composes the five artifacts.
- 🟢 [`skills/archetype-selection`](skills/archetype-selection/SKILL.md) — reference skill for archetype rules (brochure / editable_brochure / app_lite).
- 🟢 [`skills/brand-system-rules`](skills/brand-system-rules/SKILL.md) — reference skill for design-token derivation + WCAG AA gates.
- 🟢 [`scripts/select-archetype.mjs`](scripts/select-archetype.mjs) — shells the archetype decision tree directly.
- 🟢 [`config/archetypes.json`](config/archetypes.json), [`config/stack-policies.json`](config/stack-policies.json), [`config/feature-matrix.json`](config/feature-matrix.json) — source of truth for production archetype, stack policy, and feature/archetype mapping.
- 🟢 [`agents/site-planner.md`](agents/site-planner.md), [`agents/design-system-architect.md`](agents/design-system-architect.md) — heavy-lifting specialists invoked by `plan-site`.

**Exit criteria:** An approved `site-plan.json` that names a concrete starter kit. ✅

---

## Phase 3 — Starter kits 🟢

**Goal:** Ship opinionated, ready-to-scaffold project templates and a scaffold skill that copies one into the client workspace.

**Inputs:** `site-plan.json` (for starter selection).

**Outputs:** A fresh project directory under the agency's workspace root with the chosen starter copied in, a `.website-factory-project.json` marker, brand tokens / site profile patched from the brief, and todos staged for the build skill.

**Components:**
- 🟢 [`starters/astro-brochure/`](starters/astro-brochure/) — Astro 6 + Tailwind 4, static-only, MDX content.
- 🟢 [`starters/astro-sanity/`](starters/astro-sanity/) — Astro 6 + Tailwind 4 + Sanity 5 studio, CMS-driven marketing.
- 🟢 [`starters/sveltekit-business/`](starters/sveltekit-business/) — SvelteKit 2 + Svelte 5 + Tailwind 4, Supabase/Stripe adapters, feature-flagged modules.
- 🟢 [`schemas/starter-manifest.schema.json`](schemas/starter-manifest.schema.json) — per-starter metadata validator. Each `starters/*/starter.json` references it.
- 🟢 [`skills/scaffold-site`](skills/scaffold-site/SKILL.md) — reads the plan, creates a fresh workspace, runs `copy-starter` → `apply-brief` → `render-manifest`.
- 🟢 [`scripts/copy-starter.mjs`](scripts/copy-starter.mjs), [`scripts/apply-brief.mjs`](scripts/apply-brief.mjs), [`scripts/render-manifest.mjs`](scripts/render-manifest.mjs), [`scripts/create-site.mjs`](scripts/create-site.mjs) — the scaffold pipeline (built-in-only, zero-deps).

**Exit criteria:** `scaffold-site` produces a working repo from any starter. ✅

---

## Phase 4 — Build orchestration 🟢

**Goal:** Turn the scaffolded repo into a populated, green-building site: page content, feature wiring, brand integration, first commit.

**Inputs:** Scaffolded repo + `site-plan.json` + marker todos from `apply-brief`.

**Outputs:** Populated project, dev build green, marker `workflowStatus.buildSite === 'complete'`.

**Components:**
- 🟢 [`skills/build-site`](skills/build-site/SKILL.md) — drives per-page content + feature-flag wiring + design-token application.
- 🟢 [`agents/frontend-implementer.md`](agents/frontend-implementer.md) — multi-file implementation specialist invoked by `build-site`.
- 🟢 [`agents/website-factory-orchestrator.md`](agents/website-factory-orchestrator.md) — open-ended ask router; reads the marker and routes to the next unfinished phase.
- 🟢 [`hooks/hooks.json`](hooks/hooks.json) + [`scripts/hooks/normalize-json.mjs`](scripts/hooks/normalize-json.mjs) — PostToolUse hook that normalizes script-generated JSON under `sites/<slug>/`.
- 🟢 [`skills/run`](skills/run/SKILL.md) — resumable orchestrator that chains validate-brief → plan-site → scaffold-site → build-site → add-cms → qa-site → deploy-preview.

**Exit criteria:** A scaffolded site that builds and dev-runs locally on first try. ✅

---

## Phase 5 — CMS / data 🟢

**Goal:** Wire the chosen CMS (Sanity for editable_brochure) or database (Supabase for app_lite) — deploy the model, seed content, enable previews.

**Inputs:** Scaffolded repo + `site-plan.json` content model section.

**Outputs:** Deployed content model + seeded content + preview wiring. For app_lite, a migrated Supabase schema with RLS policies in place.

**Components:**
- 🟢 [`skills/add-cms`](skills/add-cms/SKILL.md) — drives the CMS-wiring step for editable_brochure + app_lite (when Sanity is layered in).
- 🟢 [`skills/cms-decision-rules`](skills/cms-decision-rules/SKILL.md) — reference skill for which CMS fits which archetype / brief.
- 🟢 [`agents/cms-integrator.md`](agents/cms-integrator.md) — heavy-lifting specialist for schema deployment + seed data.
- 🟢 `starters/astro-sanity/sanity/` — full Sanity v5 studio schema, embeddings config, and tooling.
- 🟢 `starters/sveltekit-business/supabase/` — initial migration + RLS policies + seed scripts.

**Exit criteria:** Editor can open the CMS (or app data admin) and see a working, seeded model tied to the scaffolded repo. ✅

---

## Phase 6 — QA 🟢

**Goal:** Run accessibility, performance, content, SEO, conversion, and security checks against a preview build.

**Inputs:** Preview deployment URL (or local dev build).

**Outputs:** `qa-report.json` (written under `sites/<slug>/`).

**Components:**
- 🟢 [`skills/qa-site`](skills/qa-site/SKILL.md) — drives the QA pass end-to-end.
- 🟢 [`skills/qa-standards`](skills/qa-standards/SKILL.md) — reference skill for pass/fail bars and remediation templates.
- 🟢 [`skills/content-seo-standards`](skills/content-seo-standards/SKILL.md) — reference skill for content + SEO baselines used by `qa-site`.
- 🟢 [`agents/qa-auditor.md`](agents/qa-auditor.md) — deep read-only a11y / content / SEO / conversion / security auditor.

**Exit criteria:** A QA report that either passes all gates or lists concrete remediation items. ✅

---

## Phase 7 — Deployment 🟢

**Goal:** Promote from preview → staging → production with explicit gates driven by `default_publish_mode`.

**Inputs:** Passing `qa-report.json` + marker at `buildSite=complete`.

**Outputs:** Live preview / staging / production URL(s) + a deployment record in the marker.

**Components:**
- 🟢 [`skills/deploy-preview`](skills/deploy-preview/SKILL.md) — one-click preview deploy (Vercel / Netlify / Cloudflare Pages).
- 🟢 [`skills/publish-site`](skills/publish-site/SKILL.md) — staging + production promotion gated on QA pass.
- 🟢 [`skills/security-baseline`](skills/security-baseline/SKILL.md) — reference skill for pre-promotion security checks.

**Exit criteria:** Repeatable promotion flow with no manual "click around the dashboard" step. ✅

---

## Phase 8 — Marketplace packaging 🟡

**Goal:** Ship `website-factory` as a distributable plugin.

**Inputs:** A working plugin from phases 1–7.

**Outputs:** Tagged release, packaged artifact, install instructions, listing copy.

**Components:**
- 🟢 [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json) — `author`, `homepage`, `repository`, `license`, `keywords` all populated.
- 🟢 [`CHANGELOG.md`](CHANGELOG.md) — changelog file seeded.
- 🟢 [`scripts/dev-check.mjs`](scripts/dev-check.mjs) — single-command release gate that chains manifest validation, structural checks, fixture pipelines, `claude plugin validate .`, and `node --test tests/`.
- 🟡 `.github/workflows/ci.yml` — automates `dev:check` on every push + PR.
- 🟡 `docs/release-checklist.md` — pre-release walkthrough.
- ⚪ Published marketplace listing + listing copy pointing at `examples/workflows/`.

**Exit criteria:** A clean install on a fresh Claude Code works end-to-end from intake to deployed site, installed via a plugin marketplace.

---

## Cross-cutting concerns (every phase)

- **Zero runtime npm install** — `bin/` and `scripts/` stay on Node built-ins. The plugin itself has no npm dependency; only the local dev harness uses `node --test`.
- **Schema-first seams** — changes between phases go through `schemas/`. Any script that writes an artifact is paired with a schema and a conformance test.
- **Path-portable references** — skills, hooks, and bin wrappers resolve through `${CLAUDE_PLUGIN_ROOT}` so the plugin works when installed from a client workspace, not just from the plugin repo root.
- **Tests in `tests/`** — each skill that writes an artifact gets a schema-conformance test; `dev:check` runs the full suite on every gate.
- **MCP servers added only when a phase genuinely needs one**, not speculatively.
