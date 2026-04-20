# run — phase-by-phase gate

The orchestrator enforces this checklist between every phase. A row with an unchecked gate stops the run with `workflowStatus.run = "blocked-<phase>"`. Re-run after resolving; the orchestrator picks up at the first non-complete phase.

## Pre-start

- [ ] Positional input resolved to a site-dir, plan, or brief. If unresolvable → `rr-run-no-input`.
- [ ] Every flag in `{ --publish, --from=<phase>, --stop-after=<phase>, --dry-run }`. Unknown flag → `rr-run-unknown-flag`.
- [ ] Workspace root exists (`WEBSITE_FACTORY_WORKSPACE_ROOT` or `~/websites`). Missing → `rr-run-workspace-missing`.
- [ ] Marker (if present) parses and `markerVersion = "1.0.0"`.
- [ ] `--from=<phase>` preconditions satisfied (upstream artifacts exist). Else `rr-run-from-without-prereqs`.

## Phase plan

- [ ] Phase plan composed in order: `validate-brief → plan-site → scaffold-site → build-site → add-cms → qa-site → deploy-preview [→ publish-site]`.
- [ ] Leading completed phases trimmed from the plan.
- [ ] `--stop-after` honored — later phases removed.
- [ ] `publish-site` only present when `--publish` is set.

## validate-brief

- [ ] `sites/<slug>/site-brief.json` exists and parses.
- [ ] Validates against `schemas/site-brief.schema.json` with no errors.
- [ ] Auto-fix output (if any) captured in the run log.
- [ ] Outcome: `success` → proceed. Schema errors → `blocked-validate-brief`.

## plan-site

- [ ] Validated brief present.
- [ ] `sites/<slug>/site-plan.json` written and validates against `schemas/site-plan.schema.json`.
- [ ] Plan bundle present (`site-map.md`, `content-model.json`, `design-tokens.json`, `implementation-backlog.md`).
- [ ] Outcome: `success` → proceed. Any refusal (`rr-plan-*`) → `blocked-plan-site`.

## scaffold-site

- [ ] Input (brief or plan) resolved and validated.
- [ ] `<workspace-root>/<slug>/` exists with starter tree.
- [ ] `.website-factory-project.json` written.
- [ ] `workflowStatus.createSite` / `copyStarter` / `applyBrief` / `renderManifest` / `smokeCheck` all `complete`.
- [ ] Manifest + content-seed + design-tokens + build-status artifacts present.
- [ ] Outcome: `success` → proceed. Any refusal (`rr-scaffold-*` or `sec-rr-*`) → `blocked-scaffold-site`.

## build-site

- [ ] Scaffold complete (above).
- [ ] Routes per starter implemented. Sections composed per page kind.
- [ ] Design tokens wired; no remaining `[REPLACE_WITH_*]` tokens in shipped content when `brief.contentSource` allows AI-drafting.
- [ ] `workflowStatus.build = "complete"`.
- [ ] Outcome: `success` → proceed. Any refusal → `blocked-build-site`.

## add-cms

- [ ] Build complete.
- [ ] Archetype-appropriate branch taken (brochure → skipped; editable_brochure → Sanity wired; app_lite → Supabase wired; optional Sanity on app_lite → manual integration note).
- [ ] `workflowStatus.cms in { "complete", "skipped", "needs-credentials" }`.
- [ ] No secret values committed.
- [ ] Outcome:
  - `complete` / `skipped` → proceed.
  - `needs-credentials` → proceed with a **warn**; surface in the final summary. If `--publish` is set, this becomes blocking at the publish gate.
  - refusal → `blocked-add-cms`.

## qa-site

- [ ] CMS not pending.
- [ ] `qa-report.json` exists and matches the schema in `qa-standards`.
- [ ] `qa-report.md` + `fix-list.md` written.
- [ ] Mechanical checks ran (or documented skips).
- [ ] Claude review ran.
- [ ] `workflowStatus.qa in { "pass", "pass-with-warnings" }`.
- [ ] Outcome:
  - `pass` → proceed.
  - `pass-with-warnings` → proceed with a **warn**; surface counts.
  - `fail` → `blocked-qa-site`. Do **not** advance to deploy.

## deploy-preview

- [ ] `workflowStatus.qa` in pass set.
- [ ] Host picked (plan → brief → starter default) and supported by starter.
- [ ] Host config written (`vercel.json` / `netlify.toml` / `public/_headers` + `public/_redirects` + optional `wrangler.toml`).
- [ ] `.env.preview.example` written with names + comments only.
- [ ] `notes/deploy-<host>-setup.md` written.
- [ ] `notes/deploy-summary.md` written.
- [ ] `workflowStatus.deploy in { "preview-ready", "needs-credentials" }`.
- [ ] Outcome:
  - `preview-ready` → proceed / stop if `--stop-after=deploy-preview` (the default).
  - `needs-credentials` → stop as **warn** when `--publish` is **not** set. Surface missing vars. With `--publish`, treat as `blocked-deploy-preview` — no publishing over missing credentials.
  - refusal → `blocked-deploy-preview`.

## publish-site (only when `--publish` is set)

- [ ] `workflowStatus.deploy = "preview-ready"`.
- [ ] Preview URL filled in `notes/deploy-summary.md`.
- [ ] Most recent `deploy-preview:preview-ready` history event within re-verify window. Else `rr-run-stale-preview`.
- [ ] `notes/publish-runbook.md` + `notes/publish-checklist.md` written by publish-site.
- [ ] Operator has typed the exact confirmation phrase `publish <projectSlug> to production`. If not → `awaiting-confirmation`, orchestrator stops without error. The orchestrator never types the phrase.
- [ ] `workflowStatus.publish in { "published", "awaiting-confirmation" }`.
- [ ] Outcome:
  - `published` → stop.
  - `awaiting-confirmation` → stop as natural end state.
  - `blocked-*` → `blocked-publish-site`.

## Final marker + log

- [ ] `workflowStatus.run` set to `preview-ready` / `published` / `awaiting-confirmation` / `blocked-<phase>`.
- [ ] `history[]` appended with `run:started` at the top and `run:stopped-<outcome>` at the bottom. Each phase skill adds its own history entries as it runs.
- [ ] `notes/run-log.md` updated with a `## Latest run` block at the top + an append-only tail.
- [ ] Exactly one next-step sentence printed (matches the final phase's own next-step line).

## Do-nots (orchestrator)

- Do not re-implement a phase inline.
- Do not skip gates based on the operator's urgency.
- Do not type the publish confirmation phrase.
- Do not advance past `deploy-preview` without `--publish`.
- Do not run phases in parallel.
- Do not modify `.env.*.local`, DNS, or any host credential.
