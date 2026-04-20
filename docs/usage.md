# Usage — brief to preview in one sitting

This document walks through a complete `website-factory` run: from typing `/website-factory:init-client-brief` for a new client to ending on a preview URL. It's the happy path — every phase is a `pass`, every refusal rule quietly idles, every prompt the operator gets is the expected one. Use it as a reference when you're driving your first few projects through the pipeline.

> **Prerequisites.** Claude Code with the `website-factory` plugin enabled. Node `>=22.12` on your PATH (for the runtime scripts and starters). An optional workspace root at `~/websites` — the factory creates it on demand.

## The one-line version

```
/website-factory:init-client-brief <client-slug>
/website-factory:validate-brief sites/<client-slug>/site-brief.json --fix
/website-factory:run sites/<client-slug>/site-brief.json
```

That's the whole thing. `run` chains the rest of the pipeline — validate → plan → scaffold → build → add-cms → qa → deploy-preview — and stops at `preview-ready`. You invoke `publish-site` separately (and pass a confirmation phrase) when the client signs off.

The rest of this doc unpacks each phase so you can tell a normal outcome from a blocked one.

## The pipeline at a glance

```
init-client-brief ──► validate-brief ──► plan-site ──► scaffold-site ──► build-site
                                                                               │
                            ┌──────────────────────────────────────────────────┘
                            ▼
                       add-cms ──► qa-site ──► deploy-preview ──► [publish-site]
```

Each arrow is an artifact the next phase reads. Artifacts don't disappear — re-running a later phase picks up the most recent upstream output automatically.

Where each phase writes:

| Phase | Skill | Writes |
| --- | --- | --- |
| 1 | `init-client-brief` | `sites/<slug>/site-brief.json` |
| 2 | `validate-brief` | (in-place fixes) |
| 3 | `plan-site` | `sites/<slug>/site-plan.json`, `site-map.md`, `content-model.json`, `design-tokens.json`, `implementation-backlog.md` |
| 4 | `scaffold-site` | `<workspace-root>/<slug>/` — starter tree + `.website-factory-project.json` marker + `site-manifest.json` + `content-seed.json` + `design-tokens.json` + `build-status.md` |
| 5 | `build-site` | Routes, sections, components, design tokens, content inside the starter |
| 6 | `add-cms` | `notes/cms-<provider>-setup.md`, seed docs (Sanity), migrations (Supabase) — no-op for brochure |
| 7 | `qa-site` | `qa-report.json` + `qa-report.md` + `fix-list.md` |
| 8 | `deploy-preview` | `vercel.json` / `netlify.toml` / `_headers`, `.env.preview.example`, `notes/deploy-<host>-setup.md`, `notes/deploy-summary.md` |
| 9 | `publish-site` | `notes/publish-runbook.md`, `notes/publish-checklist.md`, and after confirmation `notes/publish-summary.md` |

`run` wraps every phase and also maintains an append-only `notes/run-log.md`.

## Phase-by-phase walk

### 1. `init-client-brief` — capture the ask

```
/website-factory:init-client-brief stillwater-hall
```

The skill prompts you through exactly the fields the [template](../templates/site-brief.template.json) leaves blank: identity, audience, pages, brand colors, features, integrations, CTA, service area. It asks one grouped message per section — answer each in a single reply.

Output: `sites/stillwater-hall/site-brief.json`.

The skill refuses to overwrite an existing brief. If you're editing an existing project, open the file directly or point `validate-brief` at it.

### 2. `validate-brief` — schema + safe fixes

```
/website-factory:validate-brief sites/stillwater-hall/site-brief.json --fix
```

Runs the brief through [`schemas/site-brief.schema.json`](../schemas/site-brief.schema.json). `--fix` applies only safe normalizations (kebab-cased slugs, lowercased + 6-digit hex colors, trimmed whitespace, default `briefVersion`/`createdAt`). Structural errors are not auto-fixed.

Exit codes are surfaced as the skill's status — `valid` / `invalid`. A `valid` brief is the precondition for planning.

### 3. `plan-site` — compose the planning bundle

```
/website-factory:plan-site sites/stillwater-hall/site-brief.json
```

Delegates to the `site-planner` agent for composition and to `design-system-architect` for the token block when brand input is incomplete. Picks the production archetype (`brochure` / `editable_brochure` / `app_lite`) by applying `ac-*` rules from [`archetype-selection`](../skills/archetype-selection/SKILL.md). Every decision cites a rule id.

Writes five files under `sites/<slug>/`:

| File | For |
| --- | --- |
| `site-plan.json` | Machine-readable plan. Scaffold, build, QA, deploy all read from this. |
| `site-map.md` | Human-readable route tree. |
| `content-model.json` | Per-page content model; consumed by `add-cms` for editable_brochure. |
| `design-tokens.json` | Normalized tokens. `missingColorAnchors` lists gaps you must fill. |
| `implementation-backlog.md` | Operator-facing punch list of open questions and decisions. |

No code is written yet — this is the review stop. Read the plan, adjust the brief, and re-plan if anything looks off.

### 4. `scaffold-site` — materialize the workspace

```
/website-factory:scaffold-site sites/stillwater-hall/site-brief.json
```

(You can also pass the plan path — the skill detects `briefVersion` vs `planVersion`.)

Delegates to `bin/wf-create-site`, which runs the full scaffolding pipeline:

```
validate-brief → select-archetype → create-site → copy-starter → apply-brief → render-manifest → smoke-check
```

Result: `<workspace-root>/<slug>/` populated with the chosen starter (`astro-brochure` / `astro-sanity` / `sveltekit-business`), the marker file, and four site-level artifacts. A fresh `pnpm install && pnpm dev` works immediately — every starter ships an offline / no-credentials mode.

All subsequent skills operate on `<site-dir>` rather than `sites/<slug>/`.

### 5. `build-site` — turn placeholders into real code

```
/website-factory:build-site <site-dir>
```

Delegates to the `frontend-implementer` agent. Writes routes, sections, components, forms, galleries, FAQ, SEO head, motion, and interactive elements per the brief + plan. Upgrades placeholder copy when `brief.contentSource` allows AI drafting; preserves `[REPLACE_WITH_*]` tokens otherwise.

Sets `workflowStatus.build = "complete"` when every required section has real content.

### 6. `add-cms` — wire data for the non-brochure archetypes

```
/website-factory:add-cms <site-dir>
```

Delegates to `cms-integrator`. Behavior is archetype-aware:

| Archetype | What this does | Marker status |
| --- | --- | --- |
| `brochure` | Nothing. There's no CMS. | `skipped` |
| `editable_brochure` | Seeds Sanity documents from `content-model.json`, writes `notes/cms-sanity-setup.md`. | `complete` or `needs-credentials` |
| `app_lite` | Runs Supabase migration checks, verifies RLS, writes `notes/cms-supabase-setup.md`. Optional Stripe wiring when the brief requests payments. | `complete` or `needs-credentials` |

`needs-credentials` advances the pipeline — the gating lives in `deploy-preview`/`publish-site` where credential binding is the whole point.

### 7. `qa-site` — mechanical checks + Claude review

```
/website-factory:qa-site <site-dir>
```

Runs two halves:

- **Mechanical** — smoke-check, remaining-token sweep, secret sweep, `.gitignore` audit, `pnpm check`, `pnpm build`, `pnpm audit`.
- **Claude review** — delegates to the `qa-auditor` agent for accessibility, content hierarchy, SEO, conversion paths, and security. Findings carry `{ severity, rule, route, file, message, suggestion }`.

Writes `qa-report.json` (schema in [`qa-standards`](../skills/qa-standards/SKILL.md)), `qa-report.md`, and `fix-list.md`.

Decision logic:

- Any unresolved `critical` → `fail`.
- Any un-overridden `high` → `fail`.
- Only `medium` / `low` → `pass-with-warnings`.
- Zero findings → `pass`.

A `fail` status blocks `deploy-preview`. Address the findings, re-run `/website-factory:qa-site`, then continue.

### 8. `deploy-preview` — preview-ready, not live

```
/website-factory:deploy-preview <site-dir>
```

Picks the host from `plan.hostingPlan.platform` → `brief.hostingPlatform` → starter default. Writes host config files, a safe `.env.preview.example` (names + comments only — **no values**), and a human-readable `notes/deploy-<host>-setup.md` + `notes/deploy-summary.md`.

Gates on `qa-report.json.summary.status != "fail"`. Sets `workflowStatus.deploy` to one of:

- `preview-ready` — config written, credentials bound, ready to run the host's deploy command.
- `needs-credentials` — config written, one or more env vars still unbound.
- `blocked-qa` — refused; fix QA first.

**The skill never runs the deploy command itself.** The operator runs `vercel deploy`, `netlify deploy`, or `wrangler pages deploy` from `notes/deploy-summary.md` and confirms the preview URL resolves.

### 9. `publish-site` — production, with a safety gate

```
/website-factory:publish-site <site-dir>
```

Refuses unless:

1. QA ended `pass` or `pass-with-warnings`.
2. The preview URL in `notes/deploy-summary.md` is filled in and reachable (operator confirms in-conversation).
3. `workflowStatus.deploy === "preview-ready"`.
4. `marker.deployHost` matches the host the site was prepared for.
5. **The operator types the exact confirmation phrase** in the conversation:

   ```
   publish <projectSlug> to production
   ```

   For subdomain-switched hosts, an additional phrase is required (`I understand this ships on <subdomain>`). The phrase is contract-typed — no paraphrases, no automation, no agent typing it on your behalf.

Writes `notes/publish-runbook.md` + `notes/publish-checklist.md` up front and `notes/publish-summary.md` after the promote command completes. The skill does not run the promote command; the operator does.

## Running it end-to-end with `run`

`/website-factory:run` is the orchestrator that chains every phase above and stops at `preview-ready`.

```
# First run — pass a brief or plan path. Orchestrator detects what it is.
/website-factory:run sites/stillwater-hall/site-brief.json

# Resume after fixing a QA finding — no arguments, orchestrator defaults to
# the most recently-updated project in the workspace root.
/website-factory:run

# Push all the way to production — adds publish-site and requires the
# in-conversation confirmation phrase.
/website-factory:run ~/websites/stillwater-hall --publish

# See what would happen without running anything.
/website-factory:run ~/websites/stillwater-hall --publish --dry-run

# Re-plan from scratch after a brief change.
/website-factory:run sites/stillwater-hall/site-brief.json --from=plan-site
```

Outcomes:

- `preview-ready` — default stop. Promote when ready with `--publish`.
- `published` — every phase passed and the confirmation phrase cleared.
- `awaiting-confirmation` — orchestrator reached `publish-site` but hasn't seen the phrase yet.
- `blocked-<phase>` — a phase refused. Resolve the refusal and re-run.

Every run appends a row to `notes/run-log.md`.

## Where the marker sits in all of this

The marker is the file `<site-dir>/.website-factory-project.json`. It's the factory's canonical memory — every skill from `scaffold-site` onward reads and updates it. You can open it by hand any time to see where a project is:

```json
{
  "projectSlug": "stillwater-hall",
  "productionArchetype": "editable_brochure",
  "chosenStarter": "astro-sanity",
  "workflowStatus": {
    "createSite": "complete",
    "copyStarter": "complete",
    "applyBrief": "complete",
    "renderManifest": "complete",
    "smokeCheck": "complete",
    "build": "complete",
    "cms": "needs-credentials",
    "qa": "pass-with-warnings",
    "deploy": "preview-ready"
  }
}
```

A project with `workflowStatus.deploy === "preview-ready"` is what "the client approves the preview" maps to. A project that reaches `workflowStatus.publish === "published"` is live.

## Safety rails that fire on the happy path

Even the happy path goes through several gates — these aren't interruptions, they're working-as-intended:

- `validate-brief` refuses to plan when the brief is invalid.
- `plan-site` emits refusal rule ids (`rr-*`, `ac-*`, `fc-*`) when something in the brief forces an archetype that can't support a required feature.
- `scaffold-site` refuses to overwrite a non-empty destination without `--force`.
- `qa-site` refuses to sign off on any `critical` finding.
- `deploy-preview` writes only config + schema. Never writes real secrets.
- `publish-site` requires the exact confirmation phrase. The `run` orchestrator never types it.

If you see a refusal rule id, read it as a speed-bump, not a stop-sign — every rule carries a remediation in the skill's doc.

## Related

- [`architecture.md`](architecture.md) — how skills, agents, configs, and starters fit together.
- [`workflows.md`](workflows.md) — what each archetype-specific branch of the pipeline looks like.
- [`agents.md`](agents.md) — the six specialist agents and how phase skills delegate to them.
- [`runtime-scripts.md`](runtime-scripts.md) — the Node scripts under `scripts/` + their `bin/` wrappers.
- [`site-brief.md`](site-brief.md) — field-level reference for the intake schema.
- Top-level [`README.md`](../README.md) — the plugin's quickstart.

## Examples

- [`../examples/workflows/music-venue.md`](../examples/workflows/music-venue.md) — `editable_brochure` walkthrough (Stillwater Hall).
- [`../examples/workflows/realtor.md`](../examples/workflows/realtor.md) — `app_lite` walkthrough (Harbor & Vale Realty).
