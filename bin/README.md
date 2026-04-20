# bin/

Small Node executables invoked by skills or hooks at runtime.

**Hard rule:** Node built-ins only (`fs`, `path`, `child_process`, `url`, `crypto`, etc.). No npm dependencies. This keeps the installed plugin zero-install — anyone who enables the plugin gets a working pipeline without running `npm install`.

Shipped entries:

**Brief / archetype:**
- `wf-validate-brief` — wraps `scripts/validate-brief.mjs`. Forwards all argv, preserves exit code (0 = valid, 1 = invalid, 2 = load error). Used by the `validate-brief` and `plan-site` skills.
- `wf-select-archetype` — wraps `scripts/select-archetype.mjs`. Forwards all argv, preserves exit code (0 = clean/overridden, 1 = blocked, 2 = load error). Used by the `plan-site` skill.

**Project scaffolding:**
- `wf-create-site` — wraps `scripts/create-site.mjs`. Orchestrates the full pipeline (validate → select → copy → apply → render → smoke). Exit code (0 = pipeline clean, 1 = stage failure, 2 = load error).
- `wf-copy-starter` — wraps `scripts/copy-starter.mjs`. Copies a starter kit into a target project directory. Exit (0 = copied, 1 = refusal, 2 = load error).
- `wf-apply-brief` — wraps `scripts/apply-brief.mjs`. Patches starter files from brief data and records todos. Idempotent via brief-hash. Exit (0 = applied or no-op, 1 = could not apply, 2 = load error).
- `wf-render-manifest` — wraps `scripts/render-manifest.mjs`. Emits `site-manifest.json`, `content-seed.json`, `design-tokens.json`, `build-status.md`. Exit (0 = written, 1 = missing inputs, 2 = load error).
- `wf-smoke-check` — wraps `scripts/smoke-check.mjs`. Verifies a scaffolded project is in a coherent "ready for build" state. Exit (0 = clean, 1 = issues, 2 = load error).

See [`../docs/runtime-scripts.md`](../docs/runtime-scripts.md) for the full contract and usage examples, and [`../docs/plugin-components.md`](../docs/plugin-components.md#bin-bin) for the architectural role.
