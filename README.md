# website-factory

An end-to-end Claude Code plugin for agency-style website production. It turns a single client intake into a repeatable pipeline: plan → scaffold from a starter kit → orchestrate the build → wire CMS and data → run QA → ship. Every site that comes out the other end follows the same vetted process.

> **Status:** `0.1.0-alpha.1` — the full intake → plan → scaffold → build → CMS → QA → deploy pipeline is shipped and runnable. Marketplace packaging (phase 8) is the current work. See [`plugin-roadmap.md`](plugin-roadmap.md) and [`CHANGELOG.md`](CHANGELOG.md).

## Why this exists

Agencies repeat the same website-build motions for every new client: gather requirements, pick a stack, stand up a repo, wire a CMS, QA, deploy. `website-factory` makes that pipeline a first-class plugin so the agency runs its playbook by invoking Claude Code instead of re-deriving it each time.

## What's in the box

- **Intake** — structured client discovery captured into a typed brief.
- **Planning** — archetype pick, sitemap, content model, design tokens, implementation backlog.
- **Starter kits** — three opinionated project templates under `starters/` (`astro-brochure`, `astro-sanity`, `sveltekit-business`).
- **Build orchestration** — scaffold a workspace, patch the starter from the brief, wire features, drive content population.
- **CMS / data** — Sanity (editable_brochure) and Supabase (app_lite) model deployment + seeding + preview wiring.
- **QA** — accessibility, performance, content, SEO, conversion, and security passes with a single `qa-report.json`.
- **Deployment** — preview / staging / production promotion gates driven by `default_publish_mode`.
- **Marketplace packaging** — clean releases tagged for distribution (in progress).

Each phase is wired up with dedicated skills, agents, and scripts — see [`plugin-roadmap.md`](plugin-roadmap.md) for the component map.

## Install (dev)

```bash
nvm use
npm install            # optional — only for local dev harness
npm run validate:plugin
npm run tree
```

The installed plugin itself does **not** require `npm install`. Only this repo's local development harness does.

## End-to-end command flow

Every phase is a user-invocable skill. The happy path, one artifact tree per client:

```
/website-factory:init-client-brief <client-slug>
  → sites/<client-slug>/site-brief.json

/website-factory:validate-brief sites/<client-slug>/site-brief.json
  → report (and optional safe auto-fixes with --fix)

/website-factory:plan-site sites/<client-slug>/site-brief.json
  → sites/<client-slug>/site-plan.json
  → sites/<client-slug>/site-map.md
  → sites/<client-slug>/content-model.json
  → sites/<client-slug>/design-tokens.json
  → sites/<client-slug>/implementation-backlog.md

/website-factory:scaffold-site sites/<client-slug>/site-plan.json
  → <workspace_root>/<client-slug>/                (fresh project from chosen starter)
  → <workspace_root>/<client-slug>/.website-factory-project.json  (marker + todos)

/website-factory:build-site <workspace_root>/<client-slug>
  → pages populated, features wired, design tokens applied, dev build green

/website-factory:add-cms <workspace_root>/<client-slug>
  → deployed content model (Sanity) or migrated schema (Supabase), seeded

/website-factory:qa-site <workspace_root>/<client-slug>
  → sites/<client-slug>/qa-report.json

/website-factory:deploy-preview <workspace_root>/<client-slug>
  → live preview URL recorded in the marker

/website-factory:publish-site <workspace_root>/<client-slug>
  → promoted to staging / production per publishMode
```

Prefer to run the whole thing? `/website-factory:run` chains every phase and is resumable — a second invocation picks up at the first incomplete phase in the marker.

Most scripts are also runnable directly from the shell via the `bin/` wrappers (`${CLAUDE_PLUGIN_ROOT}/bin/wf-*` when running from a client workspace, or `./bin/wf-*` from the plugin repo):

```bash
./bin/wf-validate-brief sites/<client-slug>/site-brief.json --fix
./bin/wf-select-archetype sites/<client-slug>/site-brief.json --json
```

## Agents

Alongside the phase-driving and reference skills, the plugin ships six specialized agents that handle heavy work inside a phase. Most of the time you don't invoke them directly — Claude delegates based on the ask. You can also name an agent explicitly.

| Agent | When it kicks in |
| --- | --- |
| [`website-factory-orchestrator`](agents/website-factory-orchestrator.md) | Open-ended asks ("build me a site for acme", "what's next on this project?") — reads the marker and picks the right phase skill. |
| [`site-planner`](agents/site-planner.md) | Composing / revising `site-plan.json` from a validated brief. |
| [`design-system-architect`](agents/design-system-architect.md) | Building or auditing `design-tokens.json` against WCAG AA. |
| [`frontend-implementer`](agents/frontend-implementer.md) | Writing routes, sections, components inside a scaffolded starter. |
| [`cms-integrator`](agents/cms-integrator.md) | Wiring Sanity (editable_brochure) or Supabase + Stripe (app_lite). |
| [`qa-auditor`](agents/qa-auditor.md) | Deep read-only a11y / content / SEO / conversion / security audit. |

**Automatic delegation** (the default — Claude picks based on the ask):

```
you: I want to re-theme the acme brochure. Our primary went from teal to burnt orange.
claude: [delegates to design-system-architect, which rebuilds tokens and flags any contrast failures]
```

```
you: Finish the realtor project — it's been sitting since last week.
claude: [delegates to website-factory-orchestrator, which reads ~/websites/acme-realtor/.website-factory-project.json and runs the next phase]
```

**By name** (when you want a specific specialist):

```
you: Have the qa-auditor go over /contact and /pricing only.
claude: [invokes qa-auditor for those two routes; returns findings]
```

**Via a phase skill** (the skill decides internally):

```
/website-factory:build-site ~/websites/acme
# build-site delegates to frontend-implementer for multi-file implementation.
```

See [`docs/agents.md`](docs/agents.md) for the full skills-vs-agents split, the no-`isolation: worktree` rationale, and why the plugin does not ship a root `settings.json` (short version: it would commandeer the main thread for every session the plugin is enabled — too invasive).

## Layout

See [`docs/architecture.md`](docs/architecture.md) for the full file-tree explainer and [`docs/plugin-components.md`](docs/plugin-components.md) for what each component type is for.

## Configuration

Agency-level defaults live under `userConfig` in [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json):

| Key | Purpose |
| --- | --- |
| `default_workspace_root` | Where new client sites are scaffolded. |
| `default_package_manager` | `npm` / `pnpm` / `yarn` / `bun`. |
| `default_preview_platform` | `vercel` / `netlify` / `cloudflare` / `local`. |
| `default_publish_mode` | `preview` / `staging` / `production`. |

Per-client intake details are **not** stored here — those are captured at intake time per project, never as plugin-wide config.

## Local scripts

| Script | What it does |
| --- | --- |
| `npm run check` | Validates `plugin.json` and prints a tree summary. |
| `npm run test` | Runs the local test harness in `tests/`. |
| `npm run validate:plugin` | Validates `.claude-plugin/plugin.json` structurally (repo-local, no CLI needed). |
| `npm run validate:claude` | Runs `claude plugin validate .` — needs the Claude Code CLI on PATH. |
| `npm run tree` | Prints the plugin file tree. |
| `npm run dev:check` | Full release gate: manifest + structure + fixture dry runs + `claude plugin validate .` + `node --test tests/`. |

## Local development with the Claude Code CLI

Once the plugin is on disk, load it directly from the working copy — no install step required.

### Start Claude with the plugin loaded

```bash
# From the plugin repo root:
claude --plugin-dir .

# Or from anywhere, pointing at the checkout:
claude --plugin-dir /path/to/website-factory
```

`--plugin-dir` reads the plugin in-place, so every edit you make to `skills/`, `agents/`, `hooks/`, or `starters/` is picked up on the next reload. Use this instead of `claude plugin install .` while iterating.

### Reload after a change

While Claude is running, force the plugin to re-read from disk without restarting the CLI:

```
/reload-plugins
```

Claude re-scans `.claude-plugin/plugin.json`, all `skills/*/SKILL.md` frontmatter, every `agents/*.md`, and `hooks/hooks.json`. Cheaper than restart, and it preserves conversation history.

### Validate before pushing

Two validators, in ascending strictness:

```bash
# Repo-local — structural checks on plugin.json only. No external deps.
npm run validate:plugin

# Claude's own validator — walks the full plugin surface.
claude plugin validate .
```

`claude plugin validate .` treats every `agents/*.md` as an agent that must have YAML frontmatter, rejects `enum` on `userConfig.*` (use the description text for accepted values), and requires `title` + `description` + `default` on every `userConfig` entry. Run it before every release.

The `npm run dev:check` target runs both, plus the test suite and fixture-based pipeline dry runs, in one command:

```bash
npm run dev:check
```

Expected output on a clean tree:

```
[OK ] plugin manifest: structural validator
[OK ] skills: SKILL.md exists for every directory
[OK ] agents: *.md files present with frontmatter
[OK ] hooks: hooks.json references reachable scripts
[OK ] starters: archetype.starter dirs and manifests exist
[OK ] validate-brief: shipped valid fixture exits 0
[OK ] validate-brief: shipped invalid fixture exits 1
[OK ] select-archetype: valid fixture picks a supported starter
[OK ] select-archetype: unsupported-stack fixture blocks on rr-006
[OK ] create-site: full pipeline on tmp workspace
[OK ] claude plugin validate .
[OK ] node --test tests/

PASS — 12 passed, 0 failed, 0 skipped.
```

If `claude` is not on PATH, that one step auto-skips; pass `--skip-claude-validate` to force-skip, `--skip-tests` to skip the `node --test` pass, or `--json` for machine-readable output.

### Debugging

Start Claude with verbose logging:

```bash
claude --plugin-dir . --debug
```

This logs plugin-discovery, skill-load, agent-delegation, and hook-execution steps to the console. Useful when a skill isn't being picked up, a hook's `${CLAUDE_PLUGIN_ROOT}` is resolving wrong, or an agent's `description` isn't triggering delegation.

### Namespaced slash commands

All user-invocable skills are reached via the plugin's namespace:

```
/website-factory:init-client-brief <slug>
/website-factory:validate-brief sites/<slug>/site-brief.json [--fix]
/website-factory:plan-site sites/<slug>/site-brief.json
/website-factory:scaffold-site sites/<slug>/site-plan.json
/website-factory:build-site ~/websites/<slug>
/website-factory:add-cms ~/websites/<slug>
/website-factory:qa-site ~/websites/<slug>
/website-factory:deploy-preview ~/websites/<slug>
/website-factory:publish-site ~/websites/<slug>
/website-factory:run <site-or-brief-path> [--publish] [--from=<phase>] [--stop-after=<phase>] [--dry-run]
```

Reference skills (`archetype-selection`, `brand-system-rules`, `cms-decision-rules`, `content-seo-standards`, `qa-standards`, `security-baseline`) are marked `user-invocable: false` — they auto-load into phase skills and agents; you don't invoke them with a slash.

The `run` orchestrator chains `validate-brief → plan-site → scaffold-site → build-site → add-cms → qa-site → deploy-preview` in order, stopping at the first blocked phase. It's resumable: a second run picks up at the first non-complete phase from `.website-factory-project.json`.

### Marketplace packaging readiness

Before submitting to a plugin marketplace:

1. `npm run dev:check` is green (all 12 steps pass).
2. `claude plugin validate .` exits 0 with no warnings.
3. `CHANGELOG.md` has an entry for the release, and `plugin.json#version` matches.
4. `docs/release-checklist.md` items are all checked.
5. `sites/` and client workspaces under `~/websites/` are excluded from the package. The plugin only ships `.claude-plugin/`, `skills/`, `agents/`, `hooks/`, `scripts/`, `starters/`, `config/`, `schemas/`, `examples/`, `templates/`, `bin/`, `docs/`, `README.md`, `CHANGELOG.md`.
6. No client-identifying content exists in committed artifacts. The fixtures under `tests/fixtures/` use fictional "Acme Widgets" only.

See [`docs/release-checklist.md`](docs/release-checklist.md) for the full pre-release walkthrough.

## License

MIT — see [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json).
