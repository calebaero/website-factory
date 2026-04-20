---
name: scaffold-site
description: Take a validated site-brief (or site-plan) and stand up the project directory under the workspace root — copy the correct starter, write the marker file, apply brief-driven patches, and emit the site-manifest / content-seed / design-tokens / build-status artifacts. A thin orchestrator around scripts/create-site.mjs; does not generate page code or upgrade placeholder copy — that is build-site's job.
argument-hint: [path-to-site-brief-or-site-plan]
disable-model-invocation: true
allowed-tools: Read, Write, Bash(mkdir:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/create-site.mjs:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/select-archetype.mjs:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/validate-brief.mjs:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-create-site:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-select-archetype:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-apply-brief:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest:*)
---

# scaffold-site

User-invocable: `/website-factory:scaffold-site [path-to-site-brief-or-site-plan]`.

Creates the on-disk project for a validated brief (or plan). Copies the correct starter from [`../../starters/`](../../starters/) into the workspace root, writes `.website-factory-project.json`, patches the starter with brief values, and emits `site-manifest.json`, `content-seed.json`, `design-tokens.json`, and `build-status.md`. Leaves a machine-readable TODO list on the marker for later phases to resolve.

**Do not build page code here.** Placeholder tokens (`[REPLACE_WITH_*]`) are allowed to remain — `build-site` replaces them. Do not run `pnpm install`, `pnpm dev`, or deploy anything.

## Inputs

| Source | What |
| --- | --- |
| Argument | `[path]` — either a `site-brief.json` or a `site-plan.json`. Optional; defaults to the most recently-modified `sites/*/site-plan.json`, then `sites/*/site-brief.json`. |
| Schemas | [`../../schemas/site-brief.schema.json`](../../schemas/site-brief.schema.json), [`../../schemas/site-plan.schema.json`](../../schemas/site-plan.schema.json). |
| Configs | [`../../config/archetypes.json`](../../config/archetypes.json), [`../../config/stack-policies.json`](../../config/stack-policies.json), [`../../config/feature-matrix.json`](../../config/feature-matrix.json). |
| Runtime | [`../.${CLAUDE_PLUGIN_ROOT}/bin/wf-create-site`](../.${CLAUDE_PLUGIN_ROOT}/bin/wf-create-site) — the orchestrator this skill invokes. |
| Reference skills | [`archetype-selection`](../archetype-selection/SKILL.md) (only when input is a brief and the planner has not run). |

## Outputs

Written to `<workspace-root>/<client-slug>/` (default workspace root: `~/websites`; override with `WEBSITE_FACTORY_WORKSPACE_ROOT` env var or `--workspace-root`):

| File | Written by | Contract |
| --- | --- | --- |
| Starter tree (`package.json`, `src/`, etc.) | `copy-starter.mjs` | One of `starters/astro-brochure`, `starters/astro-sanity`, `starters/sveltekit-business`. |
| `.website-factory-project.json` | `create-site.mjs` | Marker file. Fields: `projectSlug`, `productionArchetype`, `chosenStarter`, `stack`, `briefPath`, `briefHash`, `createdAt`, `updatedAt`, `workflowStatus`, `todo[]`, `history[]`, `artifacts`. |
| `site-manifest.json` | `render-manifest.mjs` | Aggregated machine-readable view: starter, archetype, business, nav, CTA, features, pages, legal, workflow status. |
| `content-seed.json` | `render-manifest.mjs` | Per-page content scaffolds with TODO markers. |
| `design-tokens.json` | `render-manifest.mjs` | Normalized brand tokens; flags `missingColorAnchors[]`. |
| `build-status.md` | `render-manifest.mjs` | Human-readable summary (workflow table, pages, todos, next steps). |

The skill does not write anywhere else. Brief/plan files in `sites/<client-slug>/` are read-only from this skill's point of view.

## Steps

### 1 — Resolve the input

1. If `$1` is given, resolve it relative to the current directory.
2. If not given, search in order:
   - The most recently-modified `sites/*/site-plan.json`.
   - If none, the most recently-modified `sites/*/site-brief.json`.
   - If neither exists, stop and point at `/website-factory:init-client-brief` or `/website-factory:plan-site`.
3. Confirm the file exists and parses as JSON.
4. Detect input kind by top-level shape:
   - `planVersion` present → **plan** input. Use `projectSlug`, `chosenStarter`, `archetype` (the production archetype, which the plan stores under `chosenStarter` or — for pre-v1 plans — under a top-level stack block).
   - `briefVersion` present → **brief** input.
   - Anything else → stop with a load error; tell the user the path is neither a brief nor a plan.

### 2 — Validate the input

**Brief input:**

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief <brief-path>
```

Exit `0` → proceed. Exit `1` → stop; tell the user to run `/website-factory:validate-brief <brief-path>` (optionally with `--fix`) first. Exit `2` → stop; report the load error.

**Plan input:**

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief <plan-path> --schema ${CLAUDE_PLUGIN_ROOT}/schemas/site-plan.schema.json
```

Same exit-code rules. If the plan does not validate, stop and tell the user to re-run `/website-factory:plan-site` against the brief it referenced.

Never scaffold on top of an invalid brief or plan.

### 3 — Decide the invocation

Build the `wf-create-site` argv from the resolved input.

**Common flags:**

- `--brief <path-to-site-brief.json>` — always required. If the input was a plan, read `briefRef.path` from the plan, resolve relative to the plan's directory, and pass that to `wf-create-site` as the brief.
- `--json` — always. The skill parses the JSON summary to report.
- `--workspace-root <dir>` — only if the user passed one in conversation. Otherwise omit (the script resolves `WEBSITE_FACTORY_WORKSPACE_ROOT` → `~/websites`).

**Plan input adds:**

- `--starter <plan.chosenStarter>` — pass through.
- `--archetype <production-archetype>` — read from the plan; it is the starter's archetype (`brochure` / `editable_brochure` / `app_lite`), not the business vertical in `plan.archetype`. Cross-reference [`../../config/archetypes.json`](../../config/archetypes.json) by `starter` → archetype key.

Passing both `--starter` and `--archetype` skips `select-archetype`; the orchestrator trusts the plan.

**Brief-only input:** let the orchestrator run `select-archetype` itself. Do not pass `--starter` / `--archetype`.

**Optional flags (only when the user asks):**

- `--fix-brief` — apply the validator's safe fixes before running. Only forward if the user explicitly requested it in conversation.
- `--force` — allow overlaying a non-empty target. Only forward with explicit user confirmation.
- `--resume` — re-enter an existing project. Only forward when the target dir already has `.website-factory-project.json` and the user asked to continue a previous run.
- `--no-smoke` — skip smoke-check. Not recommended; only forward if the user asks.
- `--override <rule-id>` — suppress a specific refusal rule (repeatable). Only after explicit user approval — see step 5.

### 4 — Run the orchestrator

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-create-site --brief <path> --json [flags...]
```

Capture stdout (JSON summary) and stderr (human log). The script internally runs: `validate-brief` → `select-archetype` (unless skipped) → `create-site` → `copy-starter` → `apply-brief` → `render-manifest` → `smoke-check`.

Exit-code contract:
- `0` — success. Parse the JSON, report per step 6.
- `1` — a pipeline stage failed. Parse `stoppedAt` from JSON to tell the user exactly where. See step 5 for the common cases.
- `2` — load error (missing brief, unknown flag, malformed JSON). Print the stderr and stop.

### 5 — Handle refusal rules and common stops

When exit `1` with `stoppedAt: "select-archetype"`, the orchestrator's JSON payload includes the active `refusals[]`. Each entry has `{ id, severity, message }`.

Surface the block to the user in one message:

- Quote the refusal `id` (e.g. `rr-006`) and `message`.
- Name the two paths forward:
  - **Preferred** — change the brief and re-run. Cite the field the rule references.
  - **Escape hatch** — re-run this skill with `--override <rule-id>` (repeat the flag for each). Warn that every override will be recorded as a `risks[]` entry with severity `high` in any plan this site later generates.
- Stop until the user explicitly picks one path.

When exit `1` with `stoppedAt: "copy-starter"` and the message is `Refusing to write` — the target directory is non-empty. Tell the user: either pick a different slug, or pass `--force` (destructive). Never quietly force.

When exit `1` with `stoppedAt: "create-site"` and the message mentions `existing project`, the target already has a marker. Offer:
- `--resume` — re-enter the project (apply-brief will be idempotent if the brief hash matches).
- `--force` — overwrite (destructive; only with explicit user approval).

When exit `1` with `stoppedAt: "smoke-check"`, the scaffold was built but failed validation. Do not retry — report the smoke-check's findings and tell the user to inspect the project dir and `build-status.md`.

### 6 — Report

On success, print:

1. **One-line status.** Archetype picked, starter name, rule id (`ac-*`) if `select-archetype` ran.
2. **Project path.** Absolute path to `<workspace-root>/<client-slug>/`.
3. **Artifacts written.** List the four rendered files (`site-manifest.json`, `content-seed.json`, `design-tokens.json`, `build-status.md`).
4. **Workflow status.** Phases complete (`createSite`, `copyStarter`, `applyBrief`, `renderManifest`, `smokeCheck`). Phases still `pending` (`build`, `cms`, `qa`, `deploy`).
5. **Todos preview.** Count by `phase` from `marker.todo[]`. Call out anything tagged `category: "brand"` or `category: "content"` that `build-site` will need.
6. **Open questions.** If `design-tokens.json` flagged `missingColorAnchors[]`, or if the brief had `imagesLogoAvailability.logo.status = "needs-creation"`, surface them now.
7. **Next step.** Always:

   > Next: `/website-factory:build-site <project-path>`

## Idempotency

- `wf-create-site --resume` is safe. `apply-brief` is idempotent (brief-hash short-circuit), `render-manifest` is pure transform, `smoke-check` is read-only.
- Re-running without `--resume` on an existing project is blocked; the skill must present the refusal to the user before forwarding `--resume` or `--force`.
- The marker's `history[]` appends to on every run; never rewrite it.

## Do-nots

- **Do not** copy from `starters/` manually. Always go through `wf-create-site` → `copy-starter`. The script handles exclude lists, idempotency, and the marker-writing protocol.
- **Do not** edit page source, MDX, or route files. Placeholder tokens (`[REPLACE_WITH_*]`) stay for `build-site` to resolve.
- **Do not** run `pnpm install`, `pnpm dev`, or any build command. Scaffolding is decoupled from dependency install.
- **Do not** write to `sites/<client-slug>/`. The brief/plan lives there; the scaffolded project lives under the workspace root.
- **Do not** invent `--override` silently. Only forward overrides the user explicitly asked for in conversation, and echo the override set back so it is auditable.
- **Do not** skip `smoke-check` (`--no-smoke`) unless the user explicitly asks. The smoke-check is a cheap final gate.
- **Do not** set `workflowStatus.build`, `cms`, `qa`, or `deploy` from here. Those phases own their own status writes.

## Checklist

See [`checklist.md`](checklist.md) for the post-scaffold sanity checklist.

## Related

- [`../validate-brief/SKILL.md`](../validate-brief/SKILL.md) — the brief must be valid before scaffolding.
- [`../plan-site/SKILL.md`](../plan-site/SKILL.md) — when a plan exists, scaffolding uses its `chosenStarter` verbatim.
- [`../build-site/SKILL.md`](../build-site/SKILL.md) — next phase; implements routes, sections, and content on top of the scaffold.
- [`../archetype-selection/SKILL.md`](../archetype-selection/SKILL.md) — the decision-rule reference `select-archetype` consults.
- [`../.${CLAUDE_PLUGIN_ROOT}/bin/wf-create-site`](../.${CLAUDE_PLUGIN_ROOT}/bin/wf-create-site), [`../../scripts/create-site.mjs`](../../scripts/create-site.mjs) — the orchestrator.
- [`../../docs/runtime-scripts.md`](../../docs/runtime-scripts.md) — the contract for every pipeline stage.
