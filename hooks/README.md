# hooks/

Event hook scripts that attach deterministic side effects to Claude Code tool calls. Wired up through [`hooks.json`](hooks.json); helper scripts live under [`../scripts/hooks/`](../scripts/hooks/).

The plugin's posture is **conservative**: ship only what every operator would unambiguously want, and nothing that blocks the main thread. Hook scripts must use Node built-ins only so they run on a fresh checkout with no `npm install`.

## What ships today

### `PostToolUse` — normalize plugin-generated JSON

- **Matcher:** `Edit|Write|MultiEdit`
- **Script:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/hooks/normalize-json.mjs"`
- **Timeout:** 5 seconds
- **Failure mode:** always exits 0 — a hook crash never blocks the write that just happened.

**What it does.** When Claude edits or writes a `.json` file that lives inside `${CLAUDE_PLUGIN_ROOT}/sites/<slug>/` (the output directory for scaffolded projects), the hook rewrites the file in canonical `JSON.stringify(value, null, 2) + "\n"` form so the marker + per-site manifests don't end up as irregular one-line blobs. Narrow scope by design — see guardrails below.

**Guardrails (all enforced in code):**

1. **Path must be inside `${CLAUDE_PLUGIN_ROOT}`.** Files outside the plugin (e.g., the operator's own repo, random scratch dirs) are skipped.
2. **Path must be inside an allowed subtree.** Today: `sites/` only. Explicitly *not* normalized: `schemas/` (hand-authored JSON Schema), `config/` (curated tables with grid-aligned keys), `templates/` (compact blank-fill grids), `examples/briefs/` (documentation JSON meant to read like prose), and every `starters/*`'s own JSON (each starter owns its own formatting).
3. **Sentinel opt-out.** Any JSON file with `"do-not-reformat": true` as a top-level key is left untouched.
4. **Must parse.** If the file isn't valid JSON, the hook skips it silently — the hook is a formatter, not a linter.
5. **Idempotent.** When the file already matches canonical form, the hook does nothing. Second-run is always a no-op.
6. **Workspace-root sites are out of scope.** A scaffolded site in `~/websites/<slug>/` is outside the plugin root and thus unaffected — the plugin never reformats the operator's workspace.

## Hooks the plugin deliberately does not declare

1. **`PreToolUse`.** Would run before every matching tool call and could block it. The plugin never wants to block a user's write — refusals belong in skills (with visible rule ids and remediation), not in hooks.
2. **`SessionStart`.** Would fire on every Claude Code session the operator opens, even when they have no intent to use this plugin. The plugin is horizontal: silent until the operator types `/website-factory:<skill>`.
3. **`UserPromptSubmit`.** Would inject hidden context into the user's prompt. The plugin uses skill instructions + agents for that — not a hook that operators can't see from the prompt itself.
4. **Phase-gate enforcement in a hook.** Every phase gate (QA must pass before deploy-preview; confirmation phrase must match before publish-site; RLS policies must exist before production) is already enforced *inside* the skill, where it can return a structured refusal with a rule id. Moving a gate into a hook would make the refusal opaque.
5. **Workspace-root sandboxing in a hook.** Skills already refuse to touch paths outside `marker.siteDir` and the scaffolded workspace root. The sandboxing check belongs where the decision is made, not as a post-hoc filter.

## Extending the hook surface

New hooks are additive: add an entry to [`hooks.json`](hooks.json), drop the helper script in [`../scripts/hooks/`](../scripts/hooks/), document it in this README, and land the change with the test that proves it's idempotent + safe under the wrong payload shape. Any new hook must:

- Use `${CLAUDE_PLUGIN_ROOT}` for its script path (never a relative path — Claude Code runs hooks from the user's CWD).
- Validate the `file_path` (or whatever input it consumes) is inside the plugin root before acting.
- Always exit 0 on a non-fatal skip — hook failures degrade user trust in the plugin fast.
- Never read or write secrets — helper scripts should not touch `.env*`, `*.pem`, `*.key`, or any file matching a secret pattern.
- Run in < 200ms on a typical payload. Hooks block the main thread for their timeout window; we use 5s as the hard ceiling, but the target is microseconds.

See [`../docs/plugin-development.md#hooks`](../docs/plugin-development.md) for the full extension recipe.

## Related

- [`hooks.json`](hooks.json) — the declaration file.
- [`../scripts/hooks/normalize-json.mjs`](../scripts/hooks/normalize-json.mjs) — the helper.
- [`../docs/plugin-components.md#hooks-hooks`](../docs/plugin-components.md#hooks-hooks) — the plugin-component taxonomy entry.
- [`../docs/plugin-development.md`](../docs/plugin-development.md) — how to add more.
