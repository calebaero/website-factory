# Runtime scripts

The project-scaffolding layer — the scripts that take a validated brief and produce a working site workspace — lives in [`scripts/`](../scripts/) and is surfaced to skills and hooks through [`bin/`](../bin/) wrappers. Everything is Node built-ins only, zero-install.

This document describes what each runtime script does, how it's wired, and how skills should call them.

## Pipeline at a glance

```
site-brief.json ──▶ validate-brief ──▶ select-archetype ──▶ create-site ───┐
                                                                           │
   ┌───────────────────────────────────────────────────────────────────────┘
   ▼
copy-starter ──▶ apply-brief ──▶ render-manifest ──▶ smoke-check
                                                           │
                                                           ▼
                                              (ready for build-site skill)
```

The orchestrator `create-site` runs all seven stages end-to-end; any stage can also be invoked on its own against an existing project directory.

## Marker file: `.website-factory-project.json`

Every scaffolded site carries a marker file at its root. It's the anchor the runtime scripts use to answer: *"what starter was copied here, what brief was applied, what workflow stage is this project in?"*

Shape (trimmed):

```json
{
  "markerVersion": "1.0.0",
  "projectSlug": "acme-widgets",
  "productionArchetype": "brochure",
  "chosenStarter": "astro-brochure",
  "stack": { "framework": "astro", "packageManager": "pnpm", ... },
  "briefPath": "/abs/path/to/brief.json",
  "briefHash": "sha256…",
  "createdAt": "2026-04-19T…Z",
  "updatedAt": "2026-04-19T…Z",
  "workflowStatus": {
    "createSite": "complete",
    "copyStarter": "complete",
    "applyBrief": "complete",
    "renderManifest": "complete",
    "smokeCheck": "complete",
    "build": "pending",
    "cms": "pending",
    "qa": "pending",
    "deploy": "pending"
  },
  "todo": [ { "id": "content-home", "phase": "build", "category": "content", ... } ],
  "history": [ { "at": "…", "event": "create-site:begin", "by": "create-site.mjs" } ],
  "artifacts": {
    "siteManifest": "site-manifest.json",
    "contentSeed": "content-seed.json",
    "designTokens": "design-tokens.json",
    "buildStatus": "build-status.md"
  }
}
```

Workflow phases live in `scripts/lib/wf-common.mjs` under `WORKFLOW_PHASES`. Each value is one of `pending | running | complete | failed | skipped`.

## Workspace root

Project directories are created under the *workspace root*, resolved in this order:

1. `--workspace-root <dir>` CLI flag
2. `WEBSITE_FACTORY_WORKSPACE_ROOT` environment variable
3. `~/websites` (plugin userConfig default)

The workspace root is created on demand. Each client gets its own subdirectory named after its `clientSlug` (kebab-cased). Briefs themselves live elsewhere (typically `sites/<slug>/brief.json` inside the plugin repo); the workspace holds the *build* artifacts.

## Scripts

### `scripts/lib/wf-common.mjs`

Shared helpers used by every runtime script. Exports:

- **Constants** — `MARKER_FILENAME`, `MARKER_VERSION`, `WORKFLOW_PHASES`, `COPY_EXCLUDE_DIRS`, `COPY_EXCLUDE_FILES`.
- **Args / errors** — `parseArgs(argv, schema)`, `die(scope, msg, code)`.
- **Paths** — `repoRootFromScript(importMetaUrl)`, `expandTilde(p)`, `resolveWorkspaceRoot({flagValue})`, `ensureDir(path)`.
- **JSON I/O** — `readJson(path)`, `writeJson(path, value)`.
- **Directory copy** — `copyDir(src, dest, {exclude, onCopy, force})`. Skips `node_modules`, `.git`, build caches, OS junk.
- **Marker** — `readMarker(projectDir)`, `writeMarker(projectDir, marker)` (stamps `updatedAt`), `defaultWorkflowStatus()`.
- **Starter manifest** — `readStarterManifest(repoRoot, id)`, `resolveSiteProfilePath(manifest, dir)` (handles both `siteProfile` and `siteFallback` naming), `resolveDesignTokensPath(manifest, dir)`.
- **Hashing / normalization** — `sha256(input)`, `hashFile(path)`, `normalizeHex(value)`, `kebab(value)`, `truncate(str, max)`.
- **CSS** — `replaceCssVar(css, varName, newValue)`. In-place replacement that preserves indent and trailing comments.
- **Nav / footer** — `buildPrimaryNav(pagesRequired)`, `buildFooterColumns({primary, legalPages})`.

No external dependencies. Everything here should be test-covered by `tests/wf-common.test.mjs`.

### `scripts/create-site.mjs`

**Orchestrator.** Runs the full pipeline in order: `validate-brief → select-archetype → create-site → copy-starter → apply-brief → render-manifest → smoke-check`. Each stage runs as a child process so exit-code semantics stay identical whether the orchestrator or a hand-invoked script is running.

Usage:

```
node scripts/create-site.mjs --brief <path> [--workspace-root <dir>]
  [--starter <id>] [--archetype <id>] [--override <rule-id>]*
  [--force] [--json] [--fix-brief] [--resume] [--no-smoke]
```

Key behaviors:

- **Manual selection** — `--starter <id> --archetype <id>` skips `select-archetype`. Useful when a human has already picked (e.g., from the `plan-site` skill's proposal).
- **Override refusal rules** — `--override rr-xxx` or `--override fc-xxx` is forwarded to `select-archetype`.
- **Resume** — `--resume` re-enters an existing project without refusing. Stage status is restored from the marker's `workflowStatus`.
- **Force overlay** — `--force` allows `copy-starter` to overwrite existing files and allows create-site to re-enter a project even without `--resume`.
- **Skip smoke check** — `--no-smoke` runs the first six stages only. Useful when you want to hand-inspect before validating.

Exit codes: `0` clean, `1` stage failure (e.g., archetype blocked), `2` load error (brief missing, starter unknown).

### `scripts/copy-starter.mjs`

Copies one of the three starter kits (`astro-brochure`, `astro-sanity`, `sveltekit-business`) into a target project directory.

Usage:

```
node scripts/copy-starter.mjs --starter <id> --dest <project-dir> [--force] [--json]
```

- **Idempotent.** Skips files that already exist at the destination unless `--force`.
- **Safe.** Refuses to write into a non-empty directory that doesn't already carry a website-factory marker or a `starter.json`. Pass `--force` to overlay anyway.
- **Never copies** `node_modules`, build caches, `.git`, OS junk, or `.env` (even if somehow present in the starter).

This script is a pure copy — it does NOT write the marker file. The orchestrator writes the marker before copy-starter runs.

### `scripts/apply-brief.mjs`

Patches the starter's site profile, design tokens, and `package.json` with values from the brief. Appends machine-readable todos to the marker for the later `build-site` skill.

Usage:

```
node scripts/apply-brief.mjs --project <project-dir> [--brief <path>] [--json] [--dry-run]
```

What gets patched:

| Starter file | Source | Notes |
| --- | --- | --- |
| `site.json` / `site.fallback.json` | brief | `business.name`, `business.shortDescription` (≤160), `business.tagline` (≤80), `nav.primary`, `nav.footer.columns`, `cta.primary`, `motionLevel`, `serviceArea`, `toneOfVoice` |
| `tokens.css` | `brief.brandColors.*` | CSS custom properties `--color-primary`, `--color-secondary`, `--color-accent`, `--color-background`, `--color-text`, `--color-ink` (both ink vars written when brief provides a text color) |
| `package.json` | `marker.projectSlug` | `name` → `"<slug>-site"` |

Todos emitted into `marker.todo`:

- `content-<slug>` for each page in `brief.pagesRequired`
- `brand-logo`, `brand-images` when those assets are flagged as not-provided
- `feature-<name>` for each required feature the starter *supports* (disallowed features are a plan-time concern — handled earlier in `select-archetype`)
- `legal-<id>` per `legalPage`
- `brand-tokens-review` when the brief omits `brandColors.primary` or `brandColors.background`
- `cta-review` when `primaryCTA.kind === "other"`

**Idempotency:** the marker stores `briefHash` (SHA-256 of the brief file). If the hash matches and `workflowStatus.applyBrief === 'complete'`, a re-run exits with `status: no-op, reason: brief-unchanged` (exit 0). Change the brief or delete the marker's hash to force a re-application.

Dry-run (`--dry-run`) reports what would change without writing anything.

### `scripts/render-manifest.mjs`

Emits the four site-level artifacts consumed by downstream skills (build, CMS, QA, deploy). Always overwrites — cheap to re-run.

Usage:

```
node scripts/render-manifest.mjs --project <project-dir> [--json]
```

Artifacts:

| File | Purpose |
| --- | --- |
| `site-manifest.json` | Aggregated view: starter info, archetype, business/contact, nav, CTA, feature flags, pages, legal, integrations, workflow status. Machine-readable; consumed by `build-site`. Reads from the site profile (post `apply-brief`), not the brief, so overrides are respected. |
| `content-seed.json` | Per-page content scaffolds with TODO markers. Each page gets default sections based on slug (home → hero/intro/primary-cta; about → story/team; etc.) with placeholder copy. Consumed by `build-site`. |
| `design-tokens.json` | Normalized tokens (brief-derived): colors, typography, motion level, design style. `missingColorAnchors` flags gaps the plan skill must fill. |
| `build-status.md` | Human-readable Markdown summary: workflow table, pages, todos, next steps. Safe to open in any editor. |

Updates `marker.workflowStatus.renderManifest = 'complete'` and `marker.artifacts`.

### `scripts/smoke-check.mjs`

Verifies a scaffolded project is in a coherent "ready for build" state. The orchestrator runs this as the final stage; skills can also invoke it between edits to catch drift.

Usage:

```
node scripts/smoke-check.mjs --project <project-dir> [--json] [--strict]
```

Checks:

1. Marker present and well-formed (required keys, known workflow phases).
2. `chosenStarter` resolves to a known starter manifest.
3. `package.json` present and parseable; has `scripts.dev`.
4. `siteProfile` / `siteFallback` present and parseable.
5. `designTokens` file present.
6. Rendered artifacts present and parseable (after `renderManifest` reports complete).
7. Count of remaining `REPLACE_WITH_*` tokens across the tree — informational unless the count is high.
8. No unparseable JSON anywhere in the project tree.

Exit codes: `0` clean, `1` failures (or warnings under `--strict`), `2` load error. Updates `marker.workflowStatus.smokeCheck`.

## Wrappers in `bin/`

Every runtime script gets a thin `bin/wf-*` wrapper for skills and hooks to shell out without hard-coding `node + script-relative paths`:

| Wrapper | Script |
| --- | --- |
| `bin/wf-validate-brief` | `scripts/validate-brief.mjs` |
| `bin/wf-select-archetype` | `scripts/select-archetype.mjs` |
| `bin/wf-create-site` | `scripts/create-site.mjs` |
| `bin/wf-copy-starter` | `scripts/copy-starter.mjs` |
| `bin/wf-apply-brief` | `scripts/apply-brief.mjs` |
| `bin/wf-render-manifest` | `scripts/render-manifest.mjs` |
| `bin/wf-smoke-check` | `scripts/smoke-check.mjs` |

Each wrapper uses `spawnSync(process.execPath, [script, ...argv])` so exit codes and stdio pass through unchanged.

## Exit-code contract

All scripts use the same three-value contract:

| Code | Meaning |
| --- | --- |
| `0` | Success (or idempotent no-op) |
| `1` | Business-logic failure — brief invalid, archetype blocked, starter refuses destination, smoke check found issues |
| `2` | Load error — brief/starter/manifest missing, unreadable, or malformed JSON; unknown flag |

The orchestrator propagates the code of the first failing stage.

## Typical skill invocations

**"Scaffold a brand-new site from the brief":**
```
bin/wf-create-site --brief sites/acme-widgets/brief.json --json
```

**"Scaffold knowing we already picked the starter":**
```
bin/wf-create-site --brief sites/acme-widgets/brief.json \
  --starter astro-sanity --archetype editable_brochure --json
```

**"Re-apply the brief after the plan changed some fields":**
```
bin/wf-apply-brief --project ~/websites/acme-widgets --json
```

**"Refresh the machine-readable artifacts without re-copying":**
```
bin/wf-render-manifest --project ~/websites/acme-widgets --json
```

**"Sanity-check before handing off to build-site":**
```
bin/wf-smoke-check --project ~/websites/acme-widgets --strict --json
```

## Running the test suite

```
node --test tests/
```

Covers the `wf-common` helpers and an end-to-end run of the full pipeline against `tests/fixtures/brief-valid.json` (with `--starter astro-brochure --archetype brochure` to bypass the fixture's intentional `technologyStackPreference: nextjs` block).
