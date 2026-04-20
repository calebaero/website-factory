# tests/

Local-harness tests for the plugin. Run with `npm test` (backed by [`../scripts/run-tests.mjs`](../scripts/run-tests.mjs)).

**Constraints:**
- Node built-ins only. Uses `node:test` and `node:assert` — no test-framework dependencies.
- Tests must end in `.test.mjs` to be picked up by the runner.

Planned coverage as the plugin fills in:
- `plugin-manifest.test.mjs` — schema checks on `.claude-plugin/plugin.json`.
- `schemas.test.mjs` — `schemas/*.json` parse as valid JSON Schema.
- `starters.test.mjs` — every `starters/<kit>/` has a manifest and boots a copy test.
- `skills.test.mjs` — every skill has required frontmatter.

See [`../docs/plugin-components.md`](../docs/plugin-components.md#tests-tests).
