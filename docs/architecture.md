# Architecture

`website-factory` is a Claude Code plugin that encodes an agency's website-build pipeline as a set of skills, agents, hooks, starter kits, and validation scripts. The architecture is phased: each roadmap phase (intake → planning → starter kits → build orchestration → CMS/data → QA → deployment → marketplace packaging) adds components without changing the shape of the plugin.

## Design principles

1. **Dependency-light runtime.** The installed plugin only uses Node built-ins in `bin/` and `scripts/`. No post-install npm step. Anyone who enables the plugin inherits a working pipeline immediately.
2. **Agency-wide defaults, per-client overrides.** `plugin.json#userConfig` holds only defaults that apply across every client engagement. Per-client data (site name, domain, stack choice, brand assets) is captured during intake — never baked into plugin config.
3. **Starter kits are first-class.** Scaffolded projects come from vetted templates under `starters/`, not from ad-hoc generation. This makes the output auditable and reproducible.
4. **Phased gates.** Each phase produces an artifact the next phase consumes (intake brief → plan → scaffolded repo → wired CMS → QA report → deployment). Later phases refuse to run without their upstream input.
5. **Three production archetypes, no freelancing.** Every project is `brochure`, `editable_brochure`, or `app_lite`. The stack, CMS, data, auth, and payment story for each is fixed. See [`../config/archetypes.json`](../config/archetypes.json).
6. **Knowledge lives in reference skills, not in prompts.** Decision rules (archetype selection, brand system, SEO, CMS, QA, security) are captured as auto-loading, non-user-invokable skills that the planner reads each run. See "The knowledge layer" below.
7. **Configs are the source of truth for values.** Skills explain *rules*; configs hold *values* (enum lists, thresholds, feature matrices). Skills reference configs by path rather than duplicating values.
8. **MCP integration is deferred.** No MCP servers are declared yet. When a phase genuinely needs one (e.g., CMS API, hosting provider), it gets added deliberately rather than speculatively.

## File tree

```
website-factory/
├── .claude-plugin/
│   └── plugin.json           # Plugin manifest: name, description, version, keywords, agency-level userConfig.
├── skills/                   # Skills — phase-driving (user-invocable) AND reference (auto-load, user-invocable: false).
│   ├── archetype-selection/  # Reference. Rules for picking brochure / editable_brochure / app_lite.
│   ├── brand-system-rules/   # Reference. brandColors + designStyle → designTokens.
│   ├── content-seo-standards/# Reference. Per-page metadata, structured data, sitemap/robots.
│   ├── cms-decision-rules/   # Reference. When to add a CMS, which CMS, Sanity + Supabase boundary.
│   ├── qa-standards/         # Reference. Lighthouse/a11y/SEO thresholds and qa-report schema.
│   └── security-baseline/    # Reference. HTTPS/CSP/secrets/RLS/webhook signing per archetype.
├── agents/                   # Sub-agent definitions used internally by skills (research, validation, orchestration).
├── hooks/                    # Event hooks (e.g., PreToolUse, PostToolUse) that enforce gates and side effects.
├── bin/                      # Executable entry scripts invoked by skills/hooks. Node-built-ins only.
├── scripts/                  # Local dev + plugin maintenance scripts (validate, tree, tests). Node-built-ins only.
├── schemas/                  # JSON Schemas for intake briefs, plans, content models, QA reports — the typed artifacts that flow between phases.
├── templates/                # Non-project text templates: emails, client-facing docs, README stubs, PR descriptions, launch checklists.
├── config/                   # Values referenced by reference skills: archetypes, stack policies, feature matrix, QA thresholds.
│   ├── archetypes.json       # The three production archetypes — stack, CMS/data/auth/payment, allowed features, selection & refusal rules.
│   ├── stack-policies.json   # Framework/library lockdown per archetype. Allowed vs forbidden packages.
│   └── feature-matrix.json   # requiredFeatures enum → support level per archetype, forcing rules.
├── starters/                 # Opinionated project starter kits (one per archetype, named <framework>[-<cms-or-data>]).
│   ├── astro-brochure/       # ✅ Shipped — Astro v6 + TypeScript + Tailwind v4, static, no CMS.
│   ├── astro-sanity/         # ✅ Shipped — Astro v6 + TS + Tailwind v4 + Sanity v5 studio (editable_brochure).
│   └── sveltekit-business/   # ✅ Shipped — SvelteKit 2 + Svelte 5 + TS + Tailwind v4 + adapter-based Supabase, Stripe extension (app_lite).
├── docs/                     # Plugin documentation: this file, component reference, future design notes.
│   ├── architecture.md
│   ├── plugin-components.md
│   └── site-brief.md
├── examples/                 # End-to-end example runs: sample intake → sample plan → sample scaffolded output. Reference material, not tests.
├── tests/                    # Local harness tests for scripts, schemas, and skill contract checks.
├── README.md                 # Top-level orientation.
├── CHANGELOG.md              # Versioned change log.
├── plugin-roadmap.md         # Phase-by-phase roadmap.
├── package.json              # Local dev harness (not shipped with installed plugin).
├── .gitignore
└── .nvmrc
```

### Directory responsibilities in detail

- **`.claude-plugin/plugin.json`** — the only file Claude Code strictly requires. Declares the plugin to the host and exposes agency-wide `userConfig`.
- **`skills/`** — two kinds of skills live here (see "Two kinds of skills" below): phase-driving skills the agency invokes via `/website-factory:<skill>`, and reference skills that auto-load to give the planner/QA/deploy logic the rules it needs.
- **`agents/`** — internal specialists invoked by skills (e.g., a "research" agent for competitor review, a "validator" agent for intake QA). Not user-invokable directly in most cases.
- **`hooks/`** — deterministic side effects and gates: enforce that intake exists before planning runs, block deploy when QA fails, log phase transitions, etc.
- **`bin/`** — small Node entrypoints used by skills/hooks at runtime. Kept to built-ins only so the installed plugin works without `npm install`.
- **`scripts/`** — developer-facing helpers invoked via `npm run …`. Also Node-built-ins only, so they're safe to call in CI without extra install.
- **`schemas/`** — JSON Schemas that define the typed artifacts passing between phases. Upgrading schemas is how we version the pipeline.
- **`templates/`** — text templates (Handlebars-style placeholders or plain Markdown) that skills render into client-facing or repo artifacts.
- **`config/`** — values referenced by reference skills and scripts. Authoritative for enums, thresholds, and archetype profiles; **not** for user secrets.
- **`starters/`** — the project templates the factory scaffolds from. One subdirectory per production archetype. Each is a complete, copy-ready project tree.
- **`docs/`** — reference docs for plugin authors and advanced users.
- **`examples/`** — illustrative artifacts (sample intake brief, sample plan, sample scaffolded repo diff) that demonstrate the pipeline end-to-end.
- **`tests/`** — local-harness tests for the scripts, schemas, and any skill-level contracts we want to guard.

## Two kinds of skills

Everything in `skills/` is a Claude Code skill, but this plugin uses the directory for two distinct roles.

### Phase-driving skills (user-invocable)

- The agency (or a teammate) types `/website-factory:<name>` to run a pipeline phase.
- They produce or consume a schema'd artifact (`site-brief.json`, `site-plan.json`, `qa-report.json`, …).
- Examples (future): `intake-client`, `draft-plan`, `scaffold-site`, `qa-run`, `deploy-preview`.

### Reference skills (auto-load, not user-invocable)

- Frontmatter sets `user-invocable: false`.
- The `description` is written so Claude auto-loads the skill when the task contains relevant triggers (e.g. "brand", "CSP", "Lighthouse", "Sanity").
- They hold decision rules, thresholds, examples, and checklists — the knowledge a phase-driving skill needs to do its job correctly without a human re-explaining the rules each run.
- Examples (shipped today): `archetype-selection`, `brand-system-rules`, `content-seo-standards`, `cms-decision-rules`, `qa-standards`, `security-baseline`.

Reference skills explain **rules**. Configs hold **values**. A reference skill says "contrast must pass WCAG AA"; `config/archetypes.json` / `brand-system-rules/reference.md` say what the specific thresholds are. When a rule and a value disagree, the config wins — reference skills are read-only consumers.

## The knowledge layer

The knowledge layer is the triangle of `skills/<reference>/`, `config/`, and `starters/`. Each corner has a clear job and depends on the others in one direction.

```
          ┌──────────────────────────────┐
          │      Reference skills        │
          │  (rules, examples, checks)   │
          └───────────────┬──────────────┘
                          │ reads values from
                          ▼
          ┌──────────────────────────────┐
          │            Configs           │
          │ (archetypes, stacks, matrix) │
          └───────────────┬──────────────┘
                          │ picks archetype → maps to
                          ▼
          ┌──────────────────────────────┐
          │           Starters           │
          │ (runnable project templates) │
          └──────────────────────────────┘
```

### Reference skills → configs

- Each reference skill names its configs up front and links to them by path.
- A reference skill never hard-codes a value also present in a config. If the config changes (a new allowed feature, a new threshold), the skill keeps working without edits.
- Reference skills own examples, rule IDs (`ac-*`, `cms-*`, `qa-*`, `sec-rr-*`), and prose explanations that configs can't carry.

### Configs → starters

- `config/archetypes.json` names the starter for each archetype (`astro-brochure`, `astro-sanity`, `sveltekit-business`). Naming pattern: `<framework>[-<domain>]` — framework-first keeps the stack legible; the suffix names the data/CMS back-end or the site focus. The planner writes `site-plan.chosenStarter` to one of these values.
- `config/stack-policies.json` enumerates which libraries are allowed and forbidden inside each starter — enforcement happens at QA time, but the starter's `package.json` should already comply.
- `config/feature-matrix.json` tells the scaffolder which features are enabled for a given plan; each feature maps to code that exists in the relevant starter.

### Starters → reference skills

Starters are passive — they don't read skills. But they honor the outputs of reference skills:

- A starter's default `Content-Security-Policy` matches what `security-baseline/SKILL.md` prescribes for that archetype.
- A starter's default `designTokens.scss` shape matches what `brand-system-rules/SKILL.md` writes into `site-plan.designTokens`.
- A starter's Sanity schema list (editable_brochure) matches the baseline in `cms-decision-rules/SKILL.md`.

If a starter diverges, the fix is to update the starter — not to loosen the reference skill.

## Data flow between phases

```
Intake (skill)            → schemas/site-brief.schema.json → brief.json
Planning (skill + agent)  → schemas/site-plan.schema.json  → plan.json
                             ↑ reads archetype-selection, brand-system-rules,
                               content-seo-standards, cms-decision-rules,
                               security-baseline + configs
Starter kits (skill)      → starters/<archetype>/          → scaffolded repo
                             ↑ archetype decides which starter
Build orchestration       → bin/ + hooks/                  → installed, initialized repo
CMS / data (skill)        → schemas/content-model.json     → deployed content model + seed
                             ↑ cms-decision-rules decides schemas/tables
QA (skill + agent)        → schemas/qa-report.schema.json  → qa-report.json (gate)
                             ↑ reads qa-standards + security-baseline
Deployment (skill + hook) → config/deploy-gates.json       → preview / staging / prod URL
                             ↑ refuses on qa-report failures
Marketplace packaging     → scripts/                       → tagged release
```

Each arrow is an artifact a downstream phase reads. This is why `schemas/` is load-bearing: it is how phases stay decoupled. The reference skills + configs are load-bearing in a different way: they are how the *planner* stays coherent across runs without re-deriving rules every time.

## Decision traceability

Every decision the planner makes is tagged with a stable rule ID from the relevant reference skill or config:

- `ac-*` — archetype selection (`config/archetypes.json#selectionRules`, `skills/archetype-selection/`).
- `rr-*` — archetype refusals.
- `fc-*` — feature compatibility forcing rules (`config/feature-matrix.json`).
- `cms-*` / `cms-rr-*` — CMS decision / refusal (`skills/cms-decision-rules/`).
- `qa-*` — QA finding rules (`skills/qa-standards/`).
- `sec-rr-*` — security refusals (`skills/security-baseline/`).
- `risk-*`, `q-*` — plan-level risks and open questions.

Plans and QA reports reference these IDs so decisions are auditable. When a rule's meaning changes, the plan is re-evaluated rather than silently drifting.

## What is explicitly out of scope for the plugin runtime

- Private credentials or per-client secrets (those belong in the client's own repo / secret manager).
- Hosting-provider SDK dependencies in `bin/` (shelled out via `node:child_process` or delegated to MCP when added).
- Long-running build orchestration in-process (skills delegate to the user's package manager in the scaffolded project).
- Stacks or CMSes outside the three archetypes (Next.js, Nuxt, WordPress-hosted, Webflow, Squarespace, Contentful, Payload, Strapi). Alternative stacks ship as new archetypes in a future release, not as freelanced one-offs. See `config/stack-policies.json`.
