# Plugin development

Guide for people extending `website-factory` itself — adding a phase skill, adding a reference skill, adding a new starter kit, adding a hook, or preparing to add an MCP extension. The goal is to make extension routine: the plugin is opinionated about where each kind of change goes, and those opinions are what keep the pipeline auditable.

> **Orient yourself first.** Read [`architecture.md`](architecture.md) for the design principles, [`plugin-components.md`](plugin-components.md) for what each directory is for, and [`usage.md`](usage.md) for the operator-facing pipeline. The rest of this doc assumes those three.

## Layout you'll touch

```
website-factory/
├── .claude-plugin/plugin.json    # Manifest — agency-level userConfig
├── skills/<name>/SKILL.md         # Phase-driving and reference skills
├── agents/<name>.md               # Six specialist agents (see docs/agents.md)
├── hooks/hooks.json               # One conservative PostToolUse hook today
├── scripts/*.mjs                  # Runtime scripts (Node built-ins only)
├── scripts/lib/wf-common.mjs      # Shared helpers
├── scripts/hooks/*.mjs            # Hook helper scripts
├── bin/wf-*                       # Thin shebang wrappers around scripts/
├── schemas/*.schema.json          # Typed artifacts between phases
├── config/*.json                  # Values (archetypes, stacks, feature matrix)
├── starters/<id>/                 # Runnable project templates
├── templates/*                    # Non-code text templates
├── docs/*.md                      # This directory
├── examples/*                     # Reference briefs + workflow walkthroughs
├── tests/*.test.mjs               # node:test harness
└── plugin-roadmap.md              # Phase-by-phase roadmap
```

## Invariants

These hold across every extension you'll make. Break them only with a clear-eyed rationale in the PR description.

1. **Zero-install for the installed plugin.** Nothing under `bin/`, `scripts/`, or `hooks/` may `require()` an npm package. Only Node built-ins (`node:fs`, `node:path`, `node:child_process`, `node:url`, `node:crypto`, `node:os`, …). `package.json` exists solely for the local dev harness.
2. **Configs own values; skills own rules.** If you find yourself hard-coding a stack, a feature list, or a threshold into a skill, stop and put it in `config/` instead. Skills explain *why*; configs hold *what*.
3. **Stable rule ids.** Every decision the planner/QA/deploy logic makes cites a rule id from a known namespace: `ac-*` (archetype selection), `rr-*` (archetype refusal), `fc-*` (feature compatibility forcing), `cms-*` / `cms-rr-*` (CMS), `qa-*` (QA findings), `sec-rr-*` (security refusals), `risk-*` / `q-*` (plan-level). New rules get new ids — never reuse an id or change its meaning.
4. **The marker is the single source of truth once scaffolded.** Everything in `<site-dir>/.website-factory-project.json` is authoritative. Skills read and update it; they don't derive state from other places.
5. **No side effects outside the active project.** A phase skill writes to either `sites/<slug>/` (pre-scaffold) or `<site-dir>/` (post-scaffold). Never elsewhere. The hook normalizer is the one narrowly-scoped exception and is still plugin-repo-only.
6. **Plugin-agent frontmatter allowlist.** Agents under `agents/` use only `name`, `description`, `model`, `tools`, `skills`, `color`, `isolation`. Never `hooks`, `mcpServers`, `permissionMode` — those are forbidden on plugin-shipped agents.
7. **Phase skills manually invoked, not auto-routed.** Every phase-driving skill sets `disable-model-invocation: true`. The operator types `/website-factory:<name>` or the `run` orchestrator delegates. The main thread never auto-fires a disk-writing phase.

## Adding a phase-driving skill

Phase-driving skills are the ones the operator types `/website-factory:<name>` to run.

1. Create `skills/<name>/SKILL.md` with frontmatter:
   ```yaml
   ---
   name: <name>
   description: <one-line — what the skill does and what it writes>
   argument-hint: "[args in brackets]"
   disable-model-invocation: true
   allowed-tools: Read, Write, Bash(./bin/wf-<thing>:*)
   ---
   ```
   - Scope `allowed-tools` narrowly. Prefer a `bin/` wrapper to a raw `node ...` invocation so the tool allowlist stays short and legible.
   - Keep the skill thin. Delegate heavy work to a specialist agent via the main thread's automatic delegation; don't `Task(...)` from inside the skill unless you have to.
2. Define inputs / outputs explicitly in the skill body. Tables work well — see [`skills/scaffold-site/SKILL.md`](../skills/scaffold-site/SKILL.md).
3. Enumerate refusal rules with ids and remediation. Every `rr-*` should answer: when does this fire, what should the operator do about it, does it block the orchestrator.
4. Update `workflowStatus.<phase>` at the right transitions. Check the marker schema in [`runtime-scripts.md`](runtime-scripts.md) for possible values.
5. Ship a `checklist.md` alongside `SKILL.md`. Operators read it after the skill finishes to audit themselves.
6. Add the skill to [`../skills/README.md`](../skills/README.md) + [`plugin-components.md`](plugin-components.md#skills-skills) + the `run` phase graph if it's inside the orchestrator flow.
7. Add tests under `tests/` that exercise the skill via its `bin/` wrapper (not the slash command — Claude Code itself drives those).
8. Extend `CHANGELOG.md#[Unreleased]` with a bullet under "Added".

### Template to crib from

The simplest phase-driving skill is `validate-brief`: it has one job (validate), one artifact (the brief itself), one clear refusal mode. Read its SKILL.md before designing a new one.

## Adding a reference skill

Reference skills are auto-loaded, never user-invocable. They encode rules the phase-driving skills read.

1. Create `skills/<name>/SKILL.md` with frontmatter:
   ```yaml
   ---
   name: <name>
   description: <one-line — a writing style that triggers auto-load on relevant tasks>
   user-invocable: false
   ---
   ```
   - The description is the **trigger** the skill auto-loader matches. Write it like "When choosing a CMS, deciding when to add a CMS, or wiring Sanity/Supabase…" — verbs + nouns the operator will use.
2. Structure the body:
   - Lead with rule ids in a registry table (one row per rule: id, one-liner, severity, references).
   - Follow with the prose explanation of each rule.
   - Cite `../../config/<file>.json` by path when a rule refers to a config value.
3. Split long prose into `reference.md`, `checklists.md`, `examples.md` siblings. Keep `SKILL.md` under ~500 lines.
4. Add the skill to the agent `skills:` frontmatter field on any agent that needs it — see [`agents.md`](agents.md).
5. Add the skill to `skills/README.md` and `plugin-components.md`.

Reference skills ship **rules, examples, checklists**. Never a thing that writes to disk.

## Adding an agent

See [`agents.md`](agents.md) for the full frontmatter contract. Short version:

1. Create `agents/<name>.md` with allowlisted frontmatter only.
2. Write a description that starts with a proactive verb ("Use when …") and names the exact trigger.
3. Preload reference skills via the `skills:` field — only those the agent genuinely reads.
4. Scope `tools` to the narrowest set that works. Read-only agents drop `Write`/`Edit`.
5. Skip `isolation` unless the agent writes to many files across the plugin repo concurrently. None of the six agents shipped today do.
6. Add a row to the roster table in [`agents.md`](agents.md).

## Adding a starter kit

A new starter ships one new production archetype (or an alternative reference implementation for an existing one). This is the heaviest extension — a new starter adds a lot of code the factory has to scaffold reliably.

1. Pick a directory name matching the convention `<framework>[-<cms-or-data>]`. Examples today: `astro-brochure`, `astro-sanity`, `sveltekit-business`.
2. Build a complete, standalone project under `starters/<id>/`. It must:
   - Install cleanly with `pnpm install` and build cleanly with `pnpm build` on a fresh clone.
   - Ship an **offline / no-credentials mode** — first `pnpm dev` works on a fresh checkout without any external service. This is a hard requirement: `scaffold-site` verifies the first build before the CMS is wired.
   - Provide `starter.json` (manifest) with `archetype`, `customizationContract` (site-profile path, design-tokens path, optional fallback paths), replace-token inventory, brief field map, feature support matrix.
   - Provide a thorough `README.md` documenting quickstart, env vars, customization, deployment, and deliberate omissions.
   - Match the outputs of reference skills: CSP per `security-baseline`, design-token shape per `brand-system-rules`, CMS schema per `cms-decision-rules`.
   - Use the plugin's preferred host configs (`vercel.json` + `public/_headers`).
3. Register the starter in `config/archetypes.json#archetypes.<archetype>.starter` and (if it's a new archetype) add the archetype block with its `stack`, `cms`, `data`, `auth`, `payment`, `allowedFeatures`, `disallowedFeatures`, `featureCaveats`, `hostingDefault`, `whenToChoose`, `whenToUpgrade`.
4. Update `config/stack-policies.json` with the new starter's allowed + forbidden libraries.
5. Update `config/feature-matrix.json` with the new archetype's support level for every feature.
6. Update `scripts/apply-brief.mjs` + `scripts/render-manifest.mjs` if the starter uses a new site-profile path or token-replacement pattern (both are driven by `starter.json#customizationContract` — usually no changes are needed).
7. Update tests under `tests/runtime-pipeline.test.mjs` to cover scaffolding into the new starter.
8. Update `docs/workflows.md` with a branch for the new archetype.
9. Update `README.md`'s quickstart if the archetype is user-facing.

Starters must not depend on plugin runtime code. Copy one out, delete `.website-factory-project.json`, and it should be a standalone project tree.

## Adding a hook

Default: **don't**. The shipped hook is deliberately the only one — see [`hooks/hooks.json`](../hooks/hooks.json) for the rationale.

If a hook is genuinely needed:

1. Design it as a `PostToolUse` or `PreToolUse` matcher that fires only when the tool, file path, and session state are all unambiguous. Hooks that touch every `Edit` across every project are forbidden.
2. Write the helper under `scripts/hooks/<name>.mjs`. Node built-ins only. Read the Claude Code hook payload from stdin.
3. Always exit `0`. Blocking an unrelated operation because of a hook bug is never acceptable. If you need to signal, write to stderr with a `[wf-hook:<name>]` prefix.
4. Gate every write on the file living under `${CLAUDE_PLUGIN_ROOT}` and inside a narrow subtree. The normalizer's allowlist is `sites/` only — extend it only for other *script-generated* artifact dirs.
5. Register the hook in `hooks/hooks.json` with a `timeout`. Use the `${CLAUDE_PLUGIN_ROOT}` interpolation for every command path.
6. Document the hook in `hooks/README.md`: what it does, what it **doesn't** touch, and the exact scope.

Behavior that's too risky for a hook belongs in a skill. The pattern is: a skill's instructions tell the operator + Claude to do something; a hook is only for deterministic, narrow normalization that's safe to do silently on every Edit.

## Adding a runtime script

Runtime scripts (under `scripts/*.mjs`) do the heavy lifting for scaffolding, manifest generation, and smoke checks.

1. Use Node built-ins only.
2. Import shared helpers from `scripts/lib/wf-common.mjs` rather than reimplementing parseArgs, copy-dir, marker I/O, etc.
3. Follow the three-value exit-code contract: `0` clean, `1` business-logic failure, `2` load error. Honor `--json` by writing a JSON summary to stdout.
4. Write a thin `bin/wf-<name>` wrapper (shebang + `spawnSync(process.execPath, [script, ...argv])`) so skills can invoke you via a short `allowed-tools` entry.
5. Add tests under `tests/`. The existing `tests/runtime-pipeline.test.mjs` covers the end-to-end pipeline; add new cases as extra test files alongside it.
6. Add a section to `docs/runtime-scripts.md` with: inputs, outputs, exit codes, idempotency semantics, typical invocation.

Idempotency is non-negotiable. Every runtime script must either be a pure function of its inputs (render-manifest: always overwrites) or guarded by a hash in the marker (apply-brief: re-runs are no-ops if the brief hash matches).

## Adding a schema

New artifact that flows between phases:

1. Create `schemas/<name>.schema.json` as JSON Schema draft-07. Use `additionalProperties: false` on every object. Enum values should match strings used elsewhere exactly.
2. Write tests under `tests/` that load the schema + validate known-good and known-bad fixtures.
3. Version via `<name>Version` at the top of the schema and in every instance document.
4. Reference the schema by relative path from every skill / script that consumes it.

When you change a schema, bump its version and update the referencing skills' input tables.

## Adding a template

Text templates (README stubs, runbooks, PR descriptions) live under `templates/`.

- Keep placeholders consistent with existing templates — `{{ variable }}` is the house style.
- Skills that render a template should document which placeholders they substitute and which ones are passthrough.
- Never hard-code secrets or per-client values into a template; use placeholders.

## Adding MCP integration

Don't ship an MCP server with the plugin. See [`mcp-extension-plan.md`](mcp-extension-plan.md) for why and for the list of planned extension points (GitHub, Figma, Sanity, Supabase, Cloudflare, Netlify, Vercel).

When a phase genuinely needs an MCP:

1. Document the trigger in `mcp-extension-plan.md` — what call the phase wants to make, which user-managed server provides it, what the fallback is when the server isn't connected.
2. Write the skill to work **without** the MCP first. Every MCP-enabled path has a non-MCP fallback (a setup doc for the operator, a shell-out instruction, etc.).
3. Never declare `mcpServers` in the plugin manifest or in an agent — those fields are forbidden on plugin-shipped agents and risky on the manifest. The user attaches their own servers.

## Running the local dev harness

```
nvm use
npm install               # local dev dependencies only; the plugin itself doesn't need them
npm run check             # validate plugin.json + print the tree summary
npm run test              # run node:test suite under tests/
npm run validate:plugin   # manifest-only structural validation
npm run tree              # print the plugin file tree
npm run dev:check         # validate + tree + tests in one command
```

Tests are `node --test tests/` under the hood — no extra runner.

## Extending the CHANGELOG

Every user-visible change lands in `CHANGELOG.md` under `[Unreleased]`. Bullets go under one of:

- **Added** — new phase skill, new reference skill, new agent, new starter, new config field.
- **Changed** — behavior change in an existing component.
- **Fixed** — bug fix.
- **Removed** — deletion or deprecation.

Keep bullets short and specific: what changed, where it lives, one-line why.

## When to open a plugin-roadmap phase vs ship directly

Ship directly when the change:

- Is a bug fix.
- Is a new reference skill with no phase-driving implications.
- Is a new refusal rule with a stable id.
- Is a documentation-only change.

Open a roadmap phase (append to `plugin-roadmap.md`) when the change:

- Adds a new production archetype.
- Adds a new phase to the pipeline.
- Requires coordinated changes across skills + configs + starters.
- Depends on an MCP server becoming generally available.

## Related

- [`architecture.md`](architecture.md)
- [`plugin-components.md`](plugin-components.md)
- [`agents.md`](agents.md)
- [`usage.md`](usage.md)
- [`workflows.md`](workflows.md)
- [`runtime-scripts.md`](runtime-scripts.md)
- [`mcp-extension-plan.md`](mcp-extension-plan.md)
