# schemas/

JSON Schemas that type the artifacts flowing between pipeline phases. These are the seams of the factory — upgrading a schema is how we version the pipeline's contract.

All schemas are JSON Schema **draft-07** (`$schema: http://json-schema.org/draft-07/schema#`). External tools (VS Code, Ajv, CI) can validate artifacts against them directly; the plugin will ship a zero-dependency subset validator in `scripts/` as phases land.

## Current schemas

| Schema | Artifact | Phase | Version |
| --- | --- | --- | --- |
| [`site-brief.schema.json`](site-brief.schema.json) | `brief.json` — client intake | Intake | `1.0.0` |
| [`site-plan.schema.json`](site-plan.schema.json)   | `plan.json` — site plan       | Planning | `1.0.0` |
| [`starter-manifest.schema.json`](starter-manifest.schema.json) | `starter.json` — starter kit metadata | Scaffold | `1.0.0` |

## Planned schemas

- `content-model.schema.json` — CMS-ready content model (phase 5, may be derived from `site-plan.contentModel`).
- `qa-report.schema.json` — accessibility, performance, link, visual QA results (phase 6).

## Field-naming stability

Top-level field names in `site-brief` and `site-plan` are contractual. Renaming or removing them is a breaking change — bump the schema's major `$version` (`briefVersion` / `planVersion`). Additions are minor bumps. Enum values may be added freely; removals/renames are major bumps.

See [`../docs/site-brief.md`](../docs/site-brief.md) and [`../docs/architecture.md`](../docs/architecture.md#data-flow-between-phases).
