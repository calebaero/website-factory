# Release checklist

Pre-flight for cutting a `website-factory` release. Every box must be ticked before tagging and before submitting to any Claude Code plugin marketplace.

The checklist is deliberately specific — the shipped validators (`npm run dev:check`, `claude plugin validate .`) cover the mechanical shape; this document covers the judgment calls that those validators can't verify for you.

## 1. Code + tests green

- [ ] `npm run dev:check` exits 0. All 11 steps pass. This is the single gate that runs:
  - Structural validator on `.claude-plugin/plugin.json`
  - File-existence checks for every skill / agent / hook / starter
  - Fixture-based dry runs of `validate-brief`, `select-archetype`, `create-site`
  - `claude plugin validate .` (skipped if the CLI is not on PATH)
  - `node --test tests/` for the full suite
- [ ] `claude plugin validate .` exits 0. A soft `author: No author information provided` warning is acceptable only if `author` has been intentionally left blank; otherwise fill it in.
- [ ] No `TODO` / `FIXME` / `XXX` markers block the release. `grep -RInE 'TODO|FIXME|XXX' skills agents scripts schemas config hooks starters/*/starter.json` and triage each one.
- [ ] `git status` is clean. No uncommitted changes in the release commit.
- [ ] `git log --oneline main..HEAD` (or equivalent) matches what `CHANGELOG.md` says shipped.

## 2. Plugin manifest

- [ ] `.claude-plugin/plugin.json` `version` is bumped per [semver](https://semver.org/). 0.x releases are allowed to break; ≥1.0.0 needs a major bump for breaking changes.
- [ ] `CHANGELOG.md` has an entry for the new version with a date, a one-line summary, and change bullets grouped as Added / Changed / Fixed / Removed / Security where applicable.
- [ ] Every `userConfig.*` entry has `type` + `title` + `description` + `default`. No `enum` field — the validator rejects it. Accepted values live in the description text.
- [ ] `keywords[]` in `plugin.json` still describes the plugin accurately. Trim anything that drifted.
- [ ] `description` reads as an elevator pitch (under 2 sentences) — this is what a marketplace lister sees first.
- [ ] `author` is set to the agency / maintainer (or intentionally blank if submitting anonymously). Warning is OK; silently-wrong attribution is not.

## 3. Skills

- [ ] Every `skills/*/SKILL.md` has valid YAML frontmatter (parsed by `claude plugin validate .`).
- [ ] Phase-driving skills (user-invocable) have a clear `description` that starts with an imperative verb and ends with the artifact produced.
- [ ] Reference skills (`user-invocable: false`) are wired as `skills:` preloads in the agents that need them — not duplicated into agent bodies.
- [ ] Any skill that spawns an agent names the agent in its body so the delegation path is auditable.
- [ ] Frontmatter values containing `[` or `:` are double-quoted. (This bit the v0.1 release — `argument-hint: [foo] [bar]` was parsed as a flow sequence.)

## 4. Agents

- [ ] Every `agents/*.md` has YAML frontmatter with `name` matching the filename stem and a precise `description` containing the delegation trigger.
- [ ] No agent sets `hooks`, `mcpServers`, or `permissionMode` — the plugin-agent allowlist blocks these. `tests/plugin-structure.test.mjs` enforces this.
- [ ] `tools:` is scoped to the narrowest set that works. Read-only agents (`qa-auditor`, `website-factory-orchestrator`) must not list `Write` or `Edit`.
- [ ] No `isolation: worktree` unless the agent genuinely needs cross-tree isolation inside the plugin repo. The shipped six agents all run in-place by design — revisit per `docs/agents.md#isolation-decision`.
- [ ] The roster table in `docs/agents.md` matches the files on disk. The README agents table matches the roster.

## 5. Hooks

- [ ] `hooks/hooks.json` only ships the conservative PostToolUse normalizer. No PreToolUse gates (gate logic lives in phase skills), no UserPromptSubmit / SessionStart hooks (too invasive across unrelated projects).
- [ ] Every hook command references a script via `${CLAUDE_PLUGIN_ROOT}`. No absolute paths, no relative-to-cwd paths.
- [ ] Every hook script is Node built-ins only. No npm imports.
- [ ] Every hook script exits 0 on its own errors — a bug in a hook must not block unrelated Edits.

## 6. Starters

- [ ] Every archetype in `config/archetypes.json#archetypes.*.starter` maps to an existing `starters/<id>/` directory with a valid `starter.json` and `package.json`. The `plugin-structure` test asserts this.
- [ ] Each starter's `starter.json#archetype` matches what `archetypes.json` declares for it.
- [ ] No `.env` files checked into any starter. The `copy-starter` test asserts this stays out of the copy, but double-check the source.
- [ ] No `node_modules`, build artifacts (`.astro`, `.svelte-kit`, `dist`, `.next`, `.vercel`), or IDE caches committed under `starters/*/`.
- [ ] Each starter's README describes its customization contract: which files are safe to edit, which are generated, which are contract boundaries with `frontend-implementer`.

## 7. Schemas

- [ ] `schemas/site-brief.schema.json` and `schemas/site-plan.schema.json` both parse as valid JSON Schema draft-07 (the `schemas.test.mjs` suite asserts this).
- [ ] Any `required[]` key has a corresponding `properties[key]`. No dead references.
- [ ] `additionalProperties: false` is set at the root of both schemas. Per-property nested objects use `additionalProperties: false` where they mean to be strict.
- [ ] If either schema's `briefVersion` / `planVersion` bumped, document it in `CHANGELOG.md` and write a migration note in `schemas/README.md`.

## 8. Documentation

- [ ] `README.md` quickstart still works top-to-bottom with the shipped code. Run through it on a clean clone.
- [ ] `docs/plugin-development.md` references current file paths and command names. Stale `/website-factory:foo` references are a common rot point.
- [ ] `docs/agents.md` — agent roster matches disk; no references to `agents/README.md` (deleted in 0.1 release prep).
- [ ] `docs/architecture.md` — diagrams or tree snippets reflect the current top-level layout.
- [ ] `plugin-roadmap.md` items that landed in this release are moved to "Done" with the version tag.
- [ ] All internal markdown links resolve. `find docs -name '*.md' | xargs -I{} node -e "..."` is overkill; a simple eyeball pass on the primary docs catches most drift.

## 9. Secrets and client data

- [ ] No API keys, tokens, or credentials committed in `starters/*/`, `scripts/`, `config/`, `examples/`, or `templates/`. Search: `grep -RInE 'sk-[a-zA-Z0-9]{20}|SUPABASE_SERVICE_ROLE|STRIPE_SECRET_KEY|pk_live_|SG\.' skills agents scripts schemas config hooks starters`.
- [ ] No client-identifying content in `examples/` or `tests/fixtures/`. The fixtures reference "Acme Widgets" only.
- [ ] `sites/` is empty or contains only fictional examples. Every real client project lives under `~/websites/` (outside the plugin repo) and is never committed.
- [ ] `.gitignore` catches `node_modules/`, `dist/`, `.DS_Store`, `*.env`, `.vercel/`, `.cache/`.

## 10. Marketplace submission

- [ ] The plugin loads with `claude --plugin-dir /path/to/checkout` on a machine with only the repo on disk — no external deps needed.
- [ ] Every user-invocable skill works end-to-end from a fresh shell.
- [ ] `/website-factory:run tests/fixtures/brief-valid.json --dry-run` completes without error.
- [ ] Shipped artifact list: `.claude-plugin/`, `skills/`, `agents/`, `hooks/`, `scripts/`, `starters/`, `config/`, `schemas/`, `examples/`, `templates/`, `bin/`, `docs/`, `README.md`, `CHANGELOG.md`. Nothing else.
- [ ] `tests/`, `sites/` (if populated), `package.json`, `package-lock.json` are dev-only and do **not** need to ship with the marketplace bundle — confirm the packager excludes them if using one.

## 11. Tag and announce

- [ ] Tag the release: `git tag -a v<version> -m "v<version>"`.
- [ ] Push tag: `git push origin v<version>`.
- [ ] Write release notes derived from `CHANGELOG.md`. Keep to one screen. Call out breaking changes and required migrations explicitly.
- [ ] If this is the first public release, double-check the repo URL, license file, and `plugin.json#homepage` / `#repository` fields are correct (or intentionally omitted).

## After release

- Watch for a week. Plugin-discovery failures, hook errors in unrelated sessions, and skill-invocation loops all tend to surface within the first few real-world runs.
- Tag the next milestone issues in `plugin-roadmap.md` as blockers / stretch goals.
- Ship a patch release within two weeks for anything reported as broken on day one; defer polish to the next minor.

## When this checklist changes

Update this file when a release taught you something the checklist didn't catch. The plugin is a pipeline — the checklist is the test-the-pipeline step before shipping. If a regression landed anyway, the checklist is incomplete. Add the missing box; don't re-run the broken release.
