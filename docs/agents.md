# Agents

`website-factory` ships six specialized agents under [`../agents/`](../agents/). They sit alongside the phase-driving and reference skills and handle work that would otherwise bloat a skill's context: heavy planning synthesis, multi-file implementation, deep review. This doc explains what each one is for, how it differs from the skills, why none use `isolation: worktree`, and why the plugin deliberately does not ship a root `settings.json`.

## The split: skills vs agents

Both skills and agents encode capabilities, but they serve different roles here.

| | Skills | Agents |
| --- | --- | --- |
| **Phase-driving skills** (`/website-factory:<name>`) | Orchestrate a single pipeline phase. Thin. Enforce gates + update marker. | n/a |
| **Reference skills** (`user-invocable: false`) | Encode decision rules, thresholds, schemas. Read-only knowledge. | n/a |
| **Agents** | n/a | Do heavy work inside a phase: synthesis, multi-file editing, audit. Spawned by skills or by the main thread. |

The rule of thumb: **skills define *what* each phase does; agents are *who* does the heavy lifting when a phase's work would otherwise consume a lot of context or needs a specialist's shape.**

A phase-driving skill stays thin:

- Reads + writes the marker and artifacts.
- Runs the gate checks (upstream state, next-step pointer, refusal ids).
- Delegates real work to the matching agent when the operation is expensive.

An agent stays narrow:

- Has a single, precise `description` that tells Claude's delegation logic when to pick it.
- Preloads only the reference skills it genuinely needs (via the `skills:` frontmatter field).
- Writes only to the files named in its contract — never outside its lane.
- Refuses to do another agent's job.

## Agent roster

| Agent | Role | When to invoke | Preloaded skills |
| --- | --- | --- | --- |
| [`website-factory-orchestrator`](../agents/website-factory-orchestrator.md) | Routes open-ended user asks to the right phase. Reads marker + artifacts, picks the next legitimate skill, and either runs it or advises the command. Never types the publish confirmation phrase. | User describes a project without typing `/website-factory:<skill>`; user asks "what's next?"; user resumes a stalled pipeline. | — (reads artifacts on demand) |
| [`site-planner`](../agents/site-planner.md) | Heavy planning synthesis. Walks `archetype-selection` → `brand-system-rules` → `content-seo-standards` → `cms-decision-rules` → `qa-standards` → `security-baseline` and composes the five-file plan bundle. | From `/website-factory:plan-site` during composition; or when the user asks to re-plan after a brief change. | `archetype-selection`, `brand-system-rules`, `content-seo-standards`, `cms-decision-rules`, `qa-standards`, `security-baseline` |
| [`design-system-architect`](../agents/design-system-architect.md) | Turns partial brand input into a complete WCAG-AA token set. Flags `missingColorAnchors[]` rather than guessing. | From `/website-factory:plan-site` for the token block; from `/website-factory:build-site` during re-themes; or when the user asks to revise the palette. | `brand-system-rules`, `content-seo-standards` |
| [`frontend-implementer`](../agents/frontend-implementer.md) | Writes code inside a scaffolded starter: routes, sections, components, forms, galleries, SEO head, motion, interactive elements. Respects the starter's customization contract. | From `/website-factory:build-site`; or when the user asks for specific code changes in a scaffolded site. | `brand-system-rules`, `content-seo-standards`, `security-baseline` |
| [`cms-integrator`](../agents/cms-integrator.md) | Wires Sanity (editable_brochure) or Supabase + optional Stripe (app_lite). Writes setup docs + seed docs + migrations; audits RLS / CORS. No-op for brochure. | From `/website-factory:add-cms`; or when the user wants a CMS added to an already-scaffolded site. | `cms-decision-rules`, `security-baseline` |
| [`qa-auditor`](../agents/qa-auditor.md) | Deep read-only audit for accessibility, content hierarchy, SEO, conversion, security. Returns structured findings the `qa-site` skill writes into `qa-report.json`. Refuses to sign off on any critical. | From `/website-factory:qa-site` for the Claude-review pass; or when the user wants a second opinion on a specific route. | `qa-standards`, `content-seo-standards`, `security-baseline`, `brand-system-rules` |

### How phase skills delegate today

- `plan-site` → composes directly in its own context for small briefs, delegates to `site-planner` for multi-page sites and to `design-system-architect` for the token block when brand input is incomplete.
- `build-site` → delegates to `frontend-implementer` for multi-file implementation; to `design-system-architect` for any token revisions it discovers mid-build.
- `add-cms` → delegates to `cms-integrator` once it has picked the branch (brochure / sanity / supabase / manual-sanity-on-app_lite).
- `qa-site` → delegates the Claude-based review half to `qa-auditor`; handles the mechanical-check half itself.
- `scaffold-site`, `deploy-preview`, `publish-site`, `run` → orchestration-only; no agent delegation. Runtime wrappers under `bin/` do the heavy lifting.

## Frontmatter contract

Every plugin agent uses only the fields on the plugin-agent allowlist:

- `name`
- `description` — proactive verb + precise delegation trigger.
- `model` — `sonnet` / `opus` / `haiku` / `inherit`.
- `tools` — narrow whitelist; read-only agents drop `Write`/`Edit`.
- `skills` — reference-skill names preloaded into the agent's context.
- `color` — TUI convenience only.
- `isolation` — considered for every agent; see next section.

Explicitly **not** used (per the plugin contract — these are blocked for plugin-shipped agents for security reasons):

- `hooks`
- `mcpServers`
- `permissionMode`

Skill-only fields (`argument-hint`, `disable-model-invocation`, `allowed-tools`) do not appear on agents.

## Isolation decision: all agents run in the main repo, none use `worktree`

`isolation: worktree` spins the agent up inside a temporary git worktree of the repo the main thread is in. It protects concurrent or destructive work from colliding with uncommitted changes. The plugin considered it for each of the six agents and chose **not** to apply it to any of them, for two independent reasons:

1. **The heavy-write agents operate outside the plugin repo.** `frontend-implementer` and `cms-integrator` write to `<workspace-root>/<client-slug>/` (default `~/websites/<slug>`) — a directory that is either not a git repo yet or is an unrelated repo. A worktree of the plugin repo buys nothing there; the worktree only exists for the repo the agent was spawned from.

2. **The plugin-repo agents are read-only or single-artifact.** `site-planner` and `design-system-architect` write inside `sites/<client-slug>/` (a flat artifact directory), not across the plugin tree. `qa-auditor` is read-only. `website-factory-orchestrator` is read-only + delegates. None of them produce the kind of cross-tree, concurrent edits that worktree isolation prevents.

If a future agent edits many files across the plugin repo concurrently (e.g., a starter-upgrade agent that touches every `starters/<id>/`), it should revisit this decision — `isolation: worktree` would be the right default there.

## Why no root `settings.json`

Claude Code supports a root `settings.json` in a plugin that can set `"agent": "<agent-name>"` — activating that agent as the main thread whenever the plugin is enabled. It is a powerful lever and entirely the wrong one for a horizontal plugin like this.

Setting a default agent here would:

- Replace the user's normal main-thread Claude whenever they enable `website-factory`, even when they're working on an unrelated task in the same session.
- Prevent Claude's automatic delegation logic from picking *between* `website-factory-orchestrator`, `site-planner`, `frontend-implementer`, etc. based on the request's shape — because the first agent it hits would always be the one we pinned.
- Tie the plugin's UX to an agent whose description we might tune over time, producing surprising behavior for users who just want `/website-factory:init-client-brief`.

Instead, the plugin leans on precise `description` fields in each agent and lets Claude's existing delegation handle routing. `website-factory-orchestrator` exists to catch open-ended asks; the specialist agents describe their triggers tightly so they are picked only when the work matches. Users who prefer explicit control invoke agents by name (e.g., "ask the qa-auditor to review `/about`").

If a future feature genuinely needs a custom main-thread agent — e.g., an interactive intake experience — it should ship as its own *opt-in* slash command, not as a silently-activated default.

## How users invoke agents

Three paths, in priority order:

1. **Automatic delegation.** The user describes the work conversationally; Claude picks an agent based on its `description`. This is the default path for the orchestrator and specialist agents.

   ```
   user: I need to rethink the tokens on the acme brochure — our brand just shifted.
   claude: [delegates to design-system-architect automatically]
   ```

2. **Explicit by name.** The user names the agent in their ask.

   ```
   user: Can the qa-auditor review /contact and /pricing on the acme site?
   claude: [invokes qa-auditor for those two routes]
   ```

3. **Via a phase skill.** The user types `/website-factory:<skill>`; the skill decides whether to delegate internally. The user never sees this decision — they see the skill's final output.

Agents are *not* invoked with `/website-factory:<agent-name>` — agents don't live in the slash-command namespace. Skills do.

## Adding a new agent

1. Create `agents/<name>.md` with only the allowlisted frontmatter fields.
2. Write a description that starts with a proactive verb and names the exact trigger.
3. Preload only the reference skills the agent actually reads.
4. Scope `tools` to the narrowest set that works.
5. Justify `isolation` in the file body if you turn it on; the default is off.
6. Add a row to the roster table above in this file.
7. Update [`../README.md`](../README.md) if the agent is user-facing enough to show in the quickstart.

## Related

- [`plugin-components.md`](plugin-components.md#agents-agents) — where agents fit in the plugin taxonomy.
- [`architecture.md`](architecture.md) — how skills, agents, and configs feed each other.
- [`../skills/README.md`](../skills/README.md) — the skill inventory (phase-driving + reference) these agents complement.
