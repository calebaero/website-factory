---
name: run
description: "Top-level orchestrator that chains the full website-factory pipeline for one project. Runs validate-brief → plan-site → scaffold-site → build-site → add-cms → qa-site → deploy-preview in order, stopping at the first blocked phase. Stops at preview-ready by default; only calls publish-site when the operator explicitly opts in with --publish and passes the confirmation gate. Resumable — re-running picks up at the first non-complete phase."
argument-hint: "[site-or-brief-path] [--publish] [--from=<phase>] [--stop-after=<phase>] [--dry-run]"
disable-model-invocation: true
allowed-tools: Read, Write, Bash(mkdir:*), Bash(ls:*), Bash(cat:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-create-site:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-select-archetype:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-apply-brief:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-render-manifest:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-smoke-check:*)
---

# run

User-invocable: `/website-factory:run [path] [--publish] [--from=<phase>] [--stop-after=<phase>] [--dry-run]`.

The orchestrator. Takes a project (by site-dir, brief path, or plan path) and runs the phase-driving skills in order until one of three outcomes:

- **`preview-ready`** — every phase up to `deploy-preview` is `complete` / `pass` / `preview-ready`. Default stop point.
- **`published`** — only when the operator passed `--publish` **and** `publish-site`'s confirmation gate cleared.
- **`blocked-<phase>`** — a phase produced a refusal or left a blocking status. Orchestration halts; the operator resolves and re-runs.

The skill **delegates all real work** to the phase-driving skills. It does not re-implement brief validation, scaffolding, content generation, QA, deploy-prep, or publish. It reads the marker + artifacts between phases to decide whether to proceed, and writes a single run log.

**Stops at preview by default.** Production publishing is a deliberate, confirmation-gated step. Passing `--publish` without also passing publish-site's in-conversation confirmation phrase still stops at preview — the orchestrator never types the confirmation phrase on the operator's behalf.

**Resumable.** Re-running on the same site-dir jumps to the first non-complete phase. The orchestrator is safe to re-invoke after fixing a blocker.

**Never skips a gate.** `--from=<phase>` lets the operator restart from a known-good phase but does not disable upstream gates on subsequent phases (e.g., `--from=build-site` still requires a valid marker written by scaffold-site).

## Inputs

| Source | What |
| --- | --- |
| Argument | Optional positional path: a site-dir, a `sites/<slug>/site-brief.json`, or a `sites/<slug>/site-plan.json`. Defaults: look for a marker in the most recently-updated workspace project; fall back to the most recently-modified `sites/*/site-plan.json`, then `sites/*/site-brief.json`. |
| Flag | `--publish` — opt in to running `publish-site` after `deploy-preview`. Still requires the in-conversation confirmation phrase inside `publish-site`. |
| Flag | `--from=<phase>` — start at `validate-brief` / `plan-site` / `scaffold-site` / `build-site` / `add-cms` / `qa-site` / `deploy-preview` / `publish-site`. Upstream gates still apply. |
| Flag | `--stop-after=<phase>` — stop once the named phase returns a non-blocked status. Defaults to `deploy-preview`. `publish-site` is only reachable with `--publish`. |
| Flag | `--dry-run` — print the phase plan and the current marker/workflow state without invoking any phase skill. Writes nothing. |
| Marker | `<site-dir>/.website-factory-project.json` when scaffold has run. The canonical progress record. |
| Artifacts | `qa-report.json`, `notes/deploy-summary.md`, `build-status.md` — read between phases to shape next-step messages. |

## Outputs

Into `<site-dir>` once scaffold has run:

| File | When | Purpose |
| --- | --- | --- |
| `notes/run-log.md` | Every run | Append-only log — timestamp, phase, outcome, skill invoked, duration, short message. Last run's plan sits at the top under "Latest run". |
| Marker | Every run | History entries from each phase skill are appended as the orchestrator drives them. The orchestrator adds one envelope entry at the start and one at the end of each run (`run:started`, `run:stopped-<outcome>`). |

Before scaffold has run, the orchestrator writes nothing outside the `sites/<slug>/` directory controlled by `validate-brief` + `plan-site`.

## Phase graph

```
validate-brief ──► plan-site ──► scaffold-site ──► build-site ──► add-cms ──► qa-site ──► deploy-preview ──► [publish-site]
     (1)             (2)            (3)              (4)            (5)          (6)            (7)               (8)
```

Inputs / outputs per phase (summarized):

| # | Phase | Reads | Writes | Complete when |
| --- | --- | --- | --- | --- |
| 1 | `validate-brief` | `sites/<slug>/site-brief.json` | `sites/<slug>/site-brief.validated.json` (if auto-fixes applied) | brief validates against `schemas/site-brief.schema.json` with no errors. |
| 2 | `plan-site` | validated brief | `sites/<slug>/site-plan.json`, `site-map.md`, `content-model.json`, `design-tokens.json`, `implementation-backlog.md` | plan file present + valid. |
| 3 | `scaffold-site` | brief or plan | `<workspace-root>/<slug>/` with starter + marker + manifests | `workflowStatus.createSite = "complete"` and `workflowStatus.copyStarter = "complete"` and `workflowStatus.applyBrief = "complete"` and `workflowStatus.renderManifest = "complete"` and `workflowStatus.smokeCheck = "complete"`. |
| 4 | `build-site` | marker + artifacts | page code, content, tokens, components | `workflowStatus.build = "complete"`. |
| 5 | `add-cms` | marker + brief archetype | `notes/cms-*-setup.md`, seed docs (Sanity), migrations (Supabase) | `workflowStatus.cms in { "complete", "skipped", "needs-credentials" }`. `"needs-credentials"` advances the pipeline but leaves blocking todos. |
| 6 | `qa-site` | built site + manifests | `qa-report.json`, `qa-report.md`, `fix-list.md` | `workflowStatus.qa in { "pass", "pass-with-warnings" }`. `"fail"` blocks. |
| 7 | `deploy-preview` | QA + plan + brief | host config, `.env.preview.example`, `notes/deploy-<host>-setup.md`, `notes/deploy-summary.md` | `workflowStatus.deploy = "preview-ready"`. `"needs-credentials"` advances only when `--publish` is **not** set; with `--publish`, it blocks. |
| 8 | `publish-site` | preview-ready state + explicit confirmation | `notes/publish-runbook.md`, `notes/publish-checklist.md`, `notes/publish-summary.md` | `workflowStatus.publish = "published"`. `"awaiting-confirmation"` is the normal intermediate state. |

## Resolution of the input

1. If the positional path is a directory → treat as `<site-dir>`; require `.website-factory-project.json`.
2. If the positional path is a file → branch on top-level shape:
   - `planVersion` → treat as plan. Resolve `<site-dir>` from `marker.briefPath` match, or tell the operator to run scaffold-site once with the plan.
   - `briefVersion` → treat as brief. Resolve `<site-dir>` from the workspace root if a project named `marker.projectSlug` exists; otherwise run validate → plan → scaffold before anything else.
3. If no path: default to the most recently-updated project in the workspace root. If none exists, print the orchestrator's "how to start" message and stop.

## Steps

### 1 — Prep

1. Parse flags. Unknown flag → stop with usage.
2. Resolve the input (above).
3. Load marker if present. Record every `workflowStatus.*` value.
4. Load `sites/<slug>/site-plan.json` and `sites/<slug>/site-brief.json` if the slug is known.
5. Build the **phase plan**:
   - Default plan: `validate-brief → plan-site → scaffold-site → build-site → add-cms → qa-site → deploy-preview`.
   - Trim leading phases whose artifact is already present and valid (e.g., plan exists → skip validate + plan; marker exists with `scaffold` complete → skip scaffold; etc.).
   - Honor `--from`: never run phases before the named one even if their outputs are missing; instead refuse and tell the operator what to restore.
   - Honor `--stop-after`: drop every phase after the named one.
   - `--publish` adds `publish-site` unless `--stop-after` was set to something earlier.
6. Compute the per-phase preconditions. For each planned phase, list the gate it enforces (table above). If a precondition is already violated (e.g., `workflowStatus.qa = "fail"` and the planned phase is `deploy-preview`), mark the plan "blocked before start" with the failing phase.

### 2 — Dry-run (when `--dry-run` is set)

1. Print the phase plan in order.
2. For each phase: current status, preconditions, expected outputs, how long the previous run of the phase took (if the marker records it).
3. Print the expected stop point and the expected final `workflowStatus`.
4. Exit without writing anywhere.

### 3 — Run the phases

For each phase in the phase plan, in order:

1. **Re-check the precondition.** Reload the marker (other phases or the operator may have touched it). If the precondition fails, stop with `blocked-<phase>`. Write a log entry describing what must be resolved.
2. **Announce.** Print: `==> Phase N of M: <phase>`.
3. **Invoke** the phase skill with the resolved input:
   - `validate-brief <brief-path>`
   - `plan-site <brief-path>`
   - `scaffold-site <brief-or-plan-path>`
   - `build-site <site-dir>`
   - `add-cms <site-dir>`
   - `qa-site <site-dir>`
   - `deploy-preview <site-dir>`
   - `publish-site <site-dir>`
4. **Capture outcome** by re-reading the marker (for scaffold onward) or the sites/<slug> directory (for validate + plan). Classify:
   - `success` → proceed.
   - `warn` (e.g. `qa` = `pass-with-warnings`, `cms` = `needs-credentials`, `deploy` = `needs-credentials` without `--publish`) → proceed **and** surface the warning in the final summary.
   - `block` → halt the orchestrator; record `workflowStatus.run = "blocked-<phase>"` on the marker.
5. **Append to `notes/run-log.md`.** One row per phase (timestamp, phase, outcome, message, duration if available, skill invoked). When the marker does not yet exist (pre-scaffold phases), buffer entries in memory and flush them after scaffold-site writes the marker.

### 4 — `publish-site` special handling

Only reached when `--publish` is set **and** the deploy phase ended `preview-ready`.

1. Invoke `publish-site <site-dir>`.
2. `publish-site` requires the operator to type the exact confirmation phrase (see [`../publish-site/SKILL.md`](../publish-site/SKILL.md) §6). The orchestrator **does not** type or simulate the phrase.
3. Outcomes:
   - `published` → `workflowStatus.run = "published"`. Summarize.
   - `awaiting-confirmation` → treat as the natural end state. `workflowStatus.run = "awaiting-confirmation"`. Print the exact phrase required and stop.
   - `blocked-*` → `workflowStatus.run = "blocked-publish"`. Summarize and stop.

### 5 — Final summary

Write / append the "Latest run" section at the top of `notes/run-log.md` and print the same content:

```md
## Latest run — {{ ISO timestamp }}

Input: {{ resolved input path }}
Phase plan: validate-brief, plan-site, scaffold-site, build-site, add-cms, qa-site, deploy-preview{{ , publish-site if --publish }}
Flags: {{ flags echoed }}

| Phase | Outcome | Duration | Notes |
| --- | --- | --- | --- |
| validate-brief | pass / block | Ns | {{ one-line }} |
| plan-site | pass / block | Ns | |
| scaffold-site | pass / block | Ns | |
| build-site | pass / warn / block | Ns | |
| add-cms | pass / skipped / needs-credentials / block | Ns | |
| qa-site | pass / pass-with-warnings / block | Ns | {{ critical count, high count }} |
| deploy-preview | preview-ready / needs-credentials / block | Ns | {{ host }} |
| publish-site | published / awaiting-confirmation / block | Ns | {{ confirmation status }} |

**Run status:** `preview-ready` | `published` | `awaiting-confirmation` | `blocked-<phase>`
**Next step:** {{ one-line derived from the final phase's own next-step line }}
```

Marker update:

- `workflowStatus.run` ← `"preview-ready"` / `"published"` / `"awaiting-confirmation"` / `"blocked-<phase>"`.
- `history[]` ← append `run:stopped-<outcome>` with the phase plan, flags, and elapsed time.
- `updatedAt` ← now.

### 6 — Report the one-liner

Final line printed to the operator matches the status. Examples:

- `preview-ready` → "Preview ready on {{ host }}. Run the deploy command in `notes/deploy-summary.md`, verify the URL, then re-run `/website-factory:run <site-dir> --publish` when the client has approved."
- `published` → "Live at {{ productionUrl }}. See `notes/publish-summary.md`."
- `awaiting-confirmation` → "Type the confirmation phrase exactly: `publish <projectSlug> to production`."
- `blocked-qa` → "QA failed — see `qa-report.md` + `fix-list.md`, then re-run `/website-factory:run <site-dir>`."
- `blocked-deploy` → "Deploy-preview is `needs-credentials` — bind the missing variables per `notes/deploy-<host>-setup.md`, then re-run `/website-factory:run <site-dir>`."

## Refusal rules

| Rule | When | What the skill does |
| --- | --- | --- |
| `rr-run-no-input` | No site-dir, brief, or plan resolvable | Stop. Print the three starting options (`init-client-brief`, `validate-brief`, `scaffold-site`). |
| `rr-run-unknown-flag` | Any flag not in `--publish` / `--from` / `--stop-after` / `--dry-run` | Stop with usage. |
| `rr-run-from-without-prereqs` | `--from=<phase>` but upstream outputs are missing | Stop and name the missing artifacts. |
| `rr-run-publish-without-preview` | `--publish` set but prior deploy outcome is not `preview-ready` | Stop with `blocked-deploy`; do not invoke publish-site. |
| `rr-run-publish-creds-missing` | `--publish` set and any required deploy variable is still missing | Stop with `blocked-deploy`; publishing over missing credentials is never allowed. |
| `rr-run-phase-refusal` | A delegated phase skill emitted a refusal (`rr-*` or `sec-rr-*`) | Stop. Propagate the rule id and remediation into the run log + final summary. Never retry a refusal automatically. |
| `rr-run-stale-preview` | `--publish` set and the `deploy-preview:preview-ready` history event is older than the plan's re-verify window | Stop. Re-run deploy-preview first. |
| `rr-run-workspace-missing` | `WEBSITE_FACTORY_WORKSPACE_ROOT` points to a directory that doesn't exist and no `--site-dir` override is supplied | Stop with a clear remediation. |

Every refusal appends `{ event: "run:refused-<rule>" }` to marker history (or the brief's log when pre-scaffold).

## Idempotency and resumability

- The orchestrator reloads the marker between every phase. It never trusts in-memory state across phase boundaries.
- Re-running with the same input picks up at the first non-complete phase and no-ops phases whose workflow status already indicates completion.
- A phase that produces a `warn` outcome (e.g. `pass-with-warnings`, `needs-credentials`) does **not** cause the next run to re-execute it. Warnings live on `todo[]` + notes; the next run respects the existing status.
- `--from=<phase>` forces re-execution of the named phase even if its status is complete (useful for "re-plan from scratch" or "re-build after content edits").

## Do-nots

- **Do not** re-implement any phase. Delegate to the skill.
- **Do not** type the publish confirmation phrase on behalf of the operator. The confirmation is the whole point of the gate.
- **Do not** ignore a refusal by rerunning the phase. Refusals require human action.
- **Do not** invoke two phases concurrently. The phase graph is strictly sequential.
- **Do not** write to `<site-dir>` before scaffold-site runs — there is no directory yet to write into. Buffer pre-scaffold log entries and flush after scaffold.
- **Do not** touch `.env.*.local`, host credentials, DNS, or any production resource.
- **Do not** cross the publish gate on success of `pass-with-warnings` alone. Publish still requires `--publish` + the in-conversation confirmation phrase in `publish-site`.

## Examples

**First run, starting from a brief:**

```
/website-factory:run sites/acme/site-brief.json
```

Runs validate-brief → plan-site → scaffold-site → build-site → add-cms → qa-site → deploy-preview. Stops at `preview-ready` (or the first block).

**Resume after fixing QA:**

```
/website-factory:run ~/websites/acme
```

Marker shows `workflowStatus.qa = "pass"` (operator re-ran qa-site by hand, or fixed findings and let the orchestrator detect the change). Orchestrator jumps to deploy-preview.

**Push all the way to production:**

```
/website-factory:run ~/websites/acme --publish
```

Runs every phase. Stops at `awaiting-confirmation` until the operator types `publish acme to production` in conversation. publish-site then records the cut-over.

**Dry-run before executing:**

```
/website-factory:run ~/websites/acme --publish --dry-run
```

Prints the phase plan, current marker state, and the expected stop point. Writes nothing.

**Re-plan from scratch after a brief change:**

```
/website-factory:run sites/acme/site-brief.json --from=plan-site
```

Re-runs plan-site + every phase after it. Leaves the earlier artifacts alone but overwrites plan outputs.

## Templates and checklist

- [`checklist.md`](checklist.md) — the phase-by-phase gate the orchestrator enforces.
- [`run-log.template.md`](run-log.template.md) — source for `notes/run-log.md` (the append-only log shape).

## Related

- [`../validate-brief/SKILL.md`](../validate-brief/SKILL.md)
- [`../plan-site/SKILL.md`](../plan-site/SKILL.md)
- [`../scaffold-site/SKILL.md`](../scaffold-site/SKILL.md)
- [`../build-site/SKILL.md`](../build-site/SKILL.md)
- [`../add-cms/SKILL.md`](../add-cms/SKILL.md)
- [`../qa-site/SKILL.md`](../qa-site/SKILL.md)
- [`../deploy-preview/SKILL.md`](../deploy-preview/SKILL.md)
- [`../publish-site/SKILL.md`](../publish-site/SKILL.md)
