# Plugin components

Reference for every component type used by `website-factory`. Each section explains what the component is for, where it lives, and how the plugin uses it.

## Skills (`skills/`)

**What:** Capabilities packaged as a Markdown file (plus supporting files) with YAML frontmatter (`name`, `description`, optional `argument-hint`, optional `user-invocable`).

**Two flavors in this plugin:**

### Phase-driving skills (user-invocable)

**How users call them:** `/website-factory:<skill-name>` from Claude Code.

**Role:** The *phases* of the factory pipeline. Each roadmap phase lands as one or more skills:

| Phase | Example skill(s) |
| --- | --- |
| Intake | `intake-client`, `intake-review` |
| Planning | `draft-plan`, `plan-review` |
| Starter kits | `scaffold-site` |
| Build orchestration | `build-init`, `build-verify` |
| CMS / data | `wire-cms`, `seed-content` |
| QA | `qa-run`, `qa-report` |
| Deployment | `deploy-preview`, `deploy-promote` |
| Marketplace packaging | `package-release` |

**Contract:** A phase-driving skill reads its upstream artifact (from the matching `schemas/` file) and writes the downstream artifact. Phase-driving skills should be thin — heavy lifting belongs in agents or bin scripts.

### Reference skills (auto-load, not user-invocable)

**How they're called:** Not directly. Frontmatter sets `user-invocable: false`. The `description` is written so Claude's skill auto-loader picks them up when the task hits relevant triggers (e.g., "brand", "CSP", "Lighthouse", "Sanity").

**Role:** Encode the agency's opinions and decision rules so a phase-driving skill doesn't have to re-derive them every run. They live as directories with `SKILL.md` plus supporting files (`reference.md`, `checklists.md`, `examples.md`).

**Shipped today:**

| Reference skill | Purpose |
| --- | --- |
| `archetype-selection` | Pick `brochure` / `editable_brochure` / `app_lite` from a site-brief. |
| `brand-system-rules` | Turn partial brand input into a complete, accessible design-token set. |
| `content-seo-standards` | Per-page metadata, headings, URLs, images, JSON-LD, sitemaps. |
| `cms-decision-rules` | When to add a CMS, which CMS, Sanity/Supabase boundary. |
| `qa-standards` | Lighthouse / a11y / SEO / performance thresholds and the qa-report contract. |
| `security-baseline` | HTTPS, CSP, secrets, forms, RLS, webhook signing per archetype. |

**Contract:** A reference skill cites the configs it depends on (`config/archetypes.json`, `config/stack-policies.json`, `config/feature-matrix.json`) and never hard-codes a value those configs own. Rule IDs are stable across releases so plan and QA artifacts can cite them.

## Agents (`agents/`)

**What:** Sub-agent definitions invoked by skills for specialized work — research, validation, long-running analysis. Each agent is a Markdown file defining tools, scope, and prompt.

**Role in this plugin:** Agents handle work that should not pollute the main conversation's context — crawling competitor sites, diffing large schemas, running long QA sweeps.

**Rule of thumb:** If a skill needs to do something that would consume >10 tool calls of independent research, delegate it to an agent.

## Hooks (`hooks/`)

**What:** Event handlers fired by the Claude Code harness around tool calls and session events (`PreToolUse`, `PostToolUse`, `SessionStart`, etc.).

**Role in this plugin:** Hooks enforce the phase gates and keep the pipeline honest:
- Block `deploy-promote` if no passing `qa-report.json` exists.
- Append phase-transition entries to a per-project journal.
- Prevent writes outside the active client workspace root.

Hooks are configured in Claude Code settings, but their scripts live here.

## Bin (`bin/`)

**What:** Small Node executables invoked by skills or hooks at runtime.

**Constraint:** Node built-ins only (`fs`, `path`, `child_process`, `url`, `crypto`, etc.). No `require()` of npm packages. This keeps the installed plugin zero-install.

**Typical contents (future):** `render-template.mjs`, `copy-starter.mjs`, `read-brief.mjs`.

## Scripts (`scripts/`)

**What:** Developer- and maintainer-facing commands invoked via `npm run …` from this repo.

**Constraint:** Same as `bin/` — Node built-ins only — so CI doesn't need `npm install` either.

**Shipping:** These are part of the plugin repo for dev ergonomics; whether they are included in the published plugin artifact is a packaging decision made in the marketplace phase.

## Schemas (`schemas/`)

**What:** JSON Schema files that type the artifacts flowing between phases (intake brief, plan, content model, QA report).

**Role in this plugin:** The seams of the pipeline. Upgrading a schema is how we version the factory's contract.

## Templates (`templates/`)

**What:** Text templates rendered by skills into client-facing or repo artifacts — kickoff emails, README stubs, PR descriptions, launch checklists, handoff docs.

**Role in this plugin:** Non-code artifacts. Distinct from `starters/` (which are runnable project templates).

## Config (`config/`)

**What:** The values that reference skills and scripts read. The authoritative source for archetype profiles, allowed stacks, feature-matrix cells, and QA thresholds.

**Files shipped today:**

- `archetypes.json` — the three production archetypes, their stacks, allowed/disallowed features, selection rules (`ac-*`), and refusal rules (`rr-*`).
- `stack-policies.json` — allowed frameworks, languages, styling systems, and package managers per archetype; forbidden libraries list; out-of-scope stacks with refusal rationale.
- `feature-matrix.json` — every `requiredFeatures` enum value mapped to the archetypes that support it (with implementation strategy), plus forcing rules (`fc-*`).

**Not for:** User secrets, API keys, or per-client overrides. Those live with the client project, not the plugin.

## Starters (`starters/`)

**What:** Runnable project starter kits. One subdirectory per production archetype:

- `starters/astro-brochure/` — **shipped.** Astro v6 + TypeScript + Tailwind v4, static, no CMS. The reference implementation of the brochure archetype; see [`../starters/astro-brochure/README.md`](../starters/astro-brochure/README.md) for the customization contract the plugin applies at scaffold time.
- `starters/astro-sanity/` — **shipped.** Astro v6 + TypeScript + Tailwind v4 + Sanity v5 studio. The reference implementation of the `editable_brochure` archetype.
- `starters/sveltekit-business/` — **shipped.** SvelteKit 2 + Svelte 5 + TypeScript + Tailwind v4 + adapter-based Supabase (data/auth/storage) with a Stripe Checkout extension point. Reference implementation of the `app_lite` archetype.

**Naming convention:** `<framework>[-<cms-or-data>]`. Framework first so the stack is legible from the directory name; the CMS/data-layer suffix (when present) names the content back-end. The archetype is not baked into the directory name — the archetype → starter mapping lives in `config/archetypes.json`.

**Role in this plugin:** The source material the `scaffold-site` skill copies from. Each starter is a complete project tree that would work standalone if copied out. The mapping from archetype → starter lives in `config/archetypes.json#archetypes.*.starter`.

**Rule:** Starters must not depend on plugin runtime code. A starter is self-contained once copied. Starters must honor the outputs of reference skills (CSP headers match `security-baseline`; design-token shape matches `brand-system-rules`; CMS schemas match `cms-decision-rules`).

## Docs (`docs/`)

**What:** Reference material for plugin authors and advanced users. This file and `architecture.md` live here.

## Examples (`examples/`)

**What:** Illustrative end-to-end runs of the pipeline — sample intake → sample plan → sample scaffolded diff. Reference material, **not** test fixtures (tests live in `tests/`).

## Tests (`tests/`)

**What:** Local-harness tests run by `npm test`. Cover scripts, schema validity, and any skill-level contracts we want to guard.

**Constraint:** Same dependency rules — Node built-ins only. Tests use `node --test` (built-in) or plain assertion scripts.
