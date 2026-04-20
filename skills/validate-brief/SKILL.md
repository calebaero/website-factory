---
name: validate-brief
description: Validate a site-brief against schemas/site-brief.schema.json and report every field that is missing, malformed, or outside its enum. Optionally apply safe auto-fixes (whitespace trimming, slug kebab-casing, hex-color normalization, default briefVersion / createdAt). Does not change the brief beyond those explicit fixes.
argument-hint: [path]
disable-model-invocation: true
allowed-tools: Read, Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/validate-brief.mjs:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief:*)
---

# validate-brief

User-invocable: `/website-factory:validate-brief [path]`.

Contract check for a site-brief. Answers a single question: is this brief planner-ready? And if not, where exactly is it wrong?

**Do not draft a plan here.** That is `/website-factory:plan-site`.

## Inputs

| Source | What |
| --- | --- |
| Argument | `[path]` — path to a `site-brief.json`. Optional; if omitted, ask the user or default to the most recently-modified `sites/*/site-brief.json`. |
| Schema | [`../../schemas/site-brief.schema.json`](../../schemas/site-brief.schema.json) — source of truth; always loaded by the validator script. |

## Outputs

- A human-readable report: errors, warnings, and suggested fixes.
- A JSON report on request (`--json`).
- Optionally, in-place edits to the brief if the user asks for `--fix`. Only the fixes the validator emits — never content edits.

## Steps

### 1 — Resolve the brief path

1. If `$1` is given, resolve it relative to the current directory.
2. If not given:
   - If a single `sites/*/site-brief.json` exists, use it.
   - If multiple exist, ask which one.
   - If none exist, stop. Tell the user to run `/website-factory:init-client-brief <client-slug>` first.
3. Confirm the file exists before invoking the validator.

### 2 — Run the validator

Default (report only, do not touch the file):

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief <path>
```

With safe auto-fixes (only if the user asked for them):

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief <path> --fix
```

Structured output for downstream tooling:

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief <path> --json
```

Exit-code contract:
- `0` — valid.
- `1` — errors present. Some of them may be auto-fixable on a re-run with `--fix`.
- `2` — could not load the brief or the schema (missing file, invalid JSON). Report the path and stop — do not recommend `--fix`.

### 3 — Report

Show the validator's output verbatim, then add a short summary:

- **VALID** — one line: "Brief is valid. Next: `/website-factory:plan-site <path>`."
- **INVALID** — group errors by the field's top-level key (`businessName`, `pagesRequired`, etc.) so the user can see which sections need attention. For each error, quote the code (`type`, `enum`, `minLength`, `pattern`, `required`, `additionalProperties`, `format`) and the exact message the validator produced. Cite [`docs/site-brief.md`](../../docs/site-brief.md) for enum fields when it helps.
- **LOAD-ERROR** — print the path the validator tried, the JSON parse error (if any), and stop.

### 4 — Offer fixes (only if the user asks)

Auto-fixes the validator applies:

| Fix | When it fires |
| --- | --- |
| `trim-whitespace` | Any string with leading/trailing whitespace. |
| `kebab-case` on `clientSlug` | `clientSlug` has uppercase / spaces / underscores. |
| `kebab-case` on `pagesRequired[].slug` | Same, per page. |
| `normalize-hex` on `brandColors.*` and `brandColors.neutrals[]` | 3-char hex → 6-char, uppercase → lowercase. |
| `set-default briefVersion=1.0.0` | Missing. |
| `set-default createdAt=<now>` | Missing. |

Auto-fixes the validator **does not** apply — you must ask the user:
- Filling in required content fields (`businessName`, `businessDescription`, `targetAudience`, `websiteGoal`, `pagesRequired`, `designStyle`, `toneOfVoice`, etc.).
- Coercing enum values when the user wrote free-form text. Re-open the question in conversation instead.
- Deleting unknown keys reported by `additionalProperties`. Ask before removing — the user may have intended a field the schema doesn't support, which is a signal for a schema change, not silent deletion.

### 5 — Exit

Summarize in one sentence. If valid, point at `/website-factory:plan-site`. If invalid, point at the one or two fields most blocking progress.

## Do-nots

- **Do not** run `/website-factory:plan-site` automatically — even on a valid brief. The user may want to review first.
- **Do not** mutate the brief with `Edit` or `Write` directly. Only the validator's `--fix` pass may change the file, and only for the safe fixes listed above.
- **Do not** hide load errors (exit 2) by trying `--fix`. A missing file or malformed JSON is not auto-fixable.
- **Do not** silently drop fields. Ask before deleting.

## Related

- [`../init-client-brief/SKILL.md`](../init-client-brief/SKILL.md) — creates the brief this skill validates.
- [`../plan-site/SKILL.md`](../plan-site/SKILL.md) — consumes a valid brief and produces a plan.
- [`../../scripts/validate-brief.mjs`](../../scripts/validate-brief.mjs) — the underlying script.
