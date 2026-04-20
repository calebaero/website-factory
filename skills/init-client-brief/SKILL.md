---
name: init-client-brief
description: Create a new client site-brief at sites/<client-slug>/site-brief.json by walking the user through the minimum questions required to kick off planning. Asks only for fields the brief template leaves blank, in logical groups. Produces a canonical JSON brief and validates it before finishing.
argument-hint: <client-slug>
disable-model-invocation: true
allowed-tools: Read, Write, Bash(mkdir:*), Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/validate-brief.mjs:*), Bash(${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief:*), Bash(date:*)
---

# init-client-brief

User-invocable: `/website-factory:init-client-brief <client-slug>`.

Opens a fresh intake for a new client. The goal is one deterministic artifact on disk: `sites/<client-slug>/site-brief.json`, validated against [`schemas/site-brief.schema.json`](../../schemas/site-brief.schema.json), ready for `/website-factory:validate-brief` and `/website-factory:plan-site`.

**Do not generate a website here.** This skill only captures requirements.

## Inputs

| Source | What |
| --- | --- |
| Argument | `<client-slug>` — kebab-case short id for the engagement (e.g. `stillwater-hall`, `harbor-vale`). Required. |
| Template | [`../../templates/site-brief.template.json`](../../templates/site-brief.template.json) — blank-fill starting point. |
| Schema | [`../../schemas/site-brief.schema.json`](../../schemas/site-brief.schema.json) — contract the finished brief must satisfy. |
| Docs | [`../../docs/site-brief.md`](../../docs/site-brief.md) — field reference; cite when the user asks what an enum value means. |

## Outputs

- `sites/<client-slug>/site-brief.json` — canonical JSON brief. Must be valid per the schema before the skill reports success.
- No other files. The skill prints a next-step hint (`/website-factory:validate-brief` and `/website-factory:plan-site`) but does not run them.

## Steps

### 1 — Resolve client-slug and target path

1. Read `$1` from the skill arguments.
2. If missing, ask once: "What kebab-case slug should I use for this client? (e.g. `stillwater-hall`)". Validate against `^[a-z0-9]+(?:-[a-z0-9]+)*$`; re-ask on failure.
3. Target path: `sites/<client-slug>/site-brief.json` relative to the workspace root.
4. If the target already exists, stop. Tell the user the file exists and suggest `/website-factory:validate-brief sites/<client-slug>/site-brief.json` or editing it directly. Do not overwrite.

### 2 — Seed the brief from the template

1. Read `templates/site-brief.template.json`.
2. Clone the object in memory. This is the working brief.
3. Set:
   - `clientSlug` → the argument.
   - `createdAt` → current ISO-8601 date-time.
   - `briefVersion` → `"1.0.0"` (already in the template — keep it).

### 3 — Ask only for what the template leaves blank — grouped

Work through the groups below in order. **One user-facing message per group.** Inside each group, ask all of that group's open questions at once, numbered, so the user can answer in a single reply.

Skip any field the user has already filled. Never loop one-question-at-a-time.

**Group A — Identity and goal**
1. `businessName` (required)
2. `businessDescription` (required, 10–1000 chars, 1–3 sentences)
3. `targetAudience` (required, 1+ sentences; bullets OK)
4. `websiteGoal` (required, one sentence — the single most important outcome)

**Group B — Pages and structure**
5. `pagesRequired` — confirm or edit the three default pages (home, about, contact). Ask what else they need, if anything. Normalize slugs to kebab-case.
6. `contentSectionsPerPage` — only ask if the user volunteers; otherwise leave the template's defaults.

**Group C — Brand look & voice**
7. `designStyle` — pick one of the enum values (cite [`docs/site-brief.md#designstyle`](../../docs/site-brief.md#designstyle) if asked).
8. `toneOfVoice` — pick one of the enum values.
9. `brandColors` — ask for primary / accent / background / text hexes if they have them. Leave blank (template defaults) if they don't; the planner will fill gaps via [`brand-system-rules`](../brand-system-rules/SKILL.md).
10. `typographyPreferences` — ask only if they have a specific heading/body font in mind.

**Group D — Features**
11. `requiredFeatures` — pick zero or more from the enum. Confirm the template default (`["contact-form"]`) or replace entirely.
12. `primaryCTA.label` / `primaryCTA.kind` — ask what the one most important action on the site is (e.g. "buy tickets", "request a quote").

**Group E — Tech and hosting**
13. `technologyStackPreference` — default `no-preference`. Warn the user that picking something outside `{ no-preference, astro, sveltekit }` will block the plan until overridden (refusal rule `rr-006`).
14. `hostingPlatform` — default `no-preference`.
15. `publishMode` — default `preview`.

**Group F — Data / CMS / Listings / Ticketing — only if relevant**
16. Ask whether the site needs a CMS. If yes, set `cmsPreference` (cite [`cms-decision-rules`](../cms-decision-rules/SKILL.md) if asked which one).
17. Ask whether the site sells tickets. If yes, fill `ticketingNeeds`.
18. Ask whether the site shows a feed of listings. If yes, fill `listingNeeds`.
19. `dataComplexity` — default `static`. Only change if the earlier answers implied otherwise (e.g., MLS feed → `relational`).

**Group G — Legal / SEO / integrations — quick pass**
20. `legalPages` — default `["privacy-policy"]`.
21. `seoKeywords` — optional; ask only if the user wants to specify them now.
22. `integrations` — only if they mention a third-party service in earlier answers.
23. `serviceArea` — ask scope (`local` / `regional` / `national` / `international` / `online-only`) and region names if local/regional.

### 4 — Normalize

Before writing to disk, apply these transformations in memory:

- Trim whitespace on every string value.
- Lowercase and kebab-case every `pagesRequired[].slug` and `clientSlug`.
- Normalize every hex color to lowercase 6-digit form (`#ab1` → `#aabb11`).
- If the user entered values that look like enum labels but differ in case / punctuation (e.g. `"Minimalist"` for `designStyle`), coerce to the enum exact value. If there is no clean coercion, re-ask the user.
- Drop keys the user explicitly said they don't want. Do not invent values for keys the user didn't answer — leave template defaults in place.

### 5 — Write the file

1. `mkdir -p sites/<client-slug>/`.
2. Write the brief as pretty JSON (`JSON.stringify(obj, null, 2) + '\n'`).
3. Echo the path back to the user.

### 6 — Validate

Run:

```bash
${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief sites/<client-slug>/site-brief.json
```

Report the validator's output. If errors remain, list them and offer to re-open the specific fields.

### 7 — Hand off

Print the next command the user should run:

```
Next: /website-factory:validate-brief sites/<client-slug>/site-brief.json
Then: /website-factory:plan-site sites/<client-slug>/site-brief.json
```

## Do-nots

- **Do not** scaffold a starter, install dependencies, or touch `starters/`.
- **Do not** call `select-archetype`. That is the planner's job.
- **Do not** persist this brief anywhere except `sites/<client-slug>/site-brief.json`. No plugin-wide state, no `userConfig` writes.
- **Do not** invent enum values. If the user asks for a `designStyle` not in the enum, either coerce to the closest match with their consent, or use `other` and capture their phrase in `notes`.
- **Do not** batch-write a half-valid brief to disk. If step 4 can't reconcile the user's answers, ask again before step 5.

## Checklist

See [`checklist.md`](checklist.md) for the completeness gate the skill runs before step 5.
