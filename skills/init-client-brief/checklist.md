# init-client-brief — pre-write checklist

Run through this before writing `sites/<client-slug>/site-brief.json`. If any item is `no`, go back to the relevant question group in `SKILL.md`.

## Identity

- [ ] `clientSlug` matches `^[a-z0-9]+(?:-[a-z0-9]+)*$` and is ≤ 64 chars.
- [ ] `businessName` is non-empty and ≤ 200 chars.
- [ ] `businessDescription` is 10–1000 chars and reads as 1–3 sentences (not a single word).
- [ ] `targetAudience` is ≥ 3 chars and is specific enough that the planner can infer tone (not just "people").
- [ ] `websiteGoal` is one sentence naming a concrete outcome, not "have a website".

## Structure

- [ ] `pagesRequired` has at least one entry.
- [ ] Every `pagesRequired[].slug` is kebab-case and unique.
- [ ] Every `pagesRequired[].title` is non-empty.
- [ ] If the client mentioned pages beyond the template defaults, they are in the array.

## Brand

- [ ] `designStyle` is one of the enum values, not a free-form adjective.
- [ ] `toneOfVoice` is one of the enum values.
- [ ] Every populated `brandColors.*` value matches the hex pattern (`#xxx` or `#xxxxxx`).
- [ ] `typographyPreferences.scale` is one of `compact` / `comfortable` / `spacious` (default `comfortable`).

## Features and CTA

- [ ] `requiredFeatures` contains only enum values; no duplicates.
- [ ] `primaryCTA.label` is non-empty and ≤ 80 chars.
- [ ] `primaryCTA.kind` is one of the enum values.
- [ ] If `requiredFeatures` includes `ticketing`, `ticketingNeeds.enabled = true` and `platform` is set.
- [ ] If `requiredFeatures` includes `listings`, `listingNeeds.enabled = true` and `kind`/`source` are set.

## Tech and hosting

- [ ] `technologyStackPreference` is set. If outside `{ no-preference, astro, sveltekit }`, the user was warned that planning will block on `rr-006` until overridden.
- [ ] `hostingPlatform` is set.
- [ ] `publishMode` is one of `preview` / `staging` / `production`.

## Data / CMS

- [ ] `cmsPreference` is set (default `none`).
- [ ] `contentSource` is set (default `client-provided`).
- [ ] `dataComplexity` is set (default `static`). If the user described a feed of listings or user accounts, this should NOT be `static`.

## Legal and SEO

- [ ] `legalPages` includes `privacy-policy` unless the client explicitly opted out.
- [ ] `seoKeywords` is an array (may be empty).

## Housekeeping

- [ ] `briefVersion` is `"1.0.0"`.
- [ ] `createdAt` is a valid ISO-8601 date-time captured at init time.
- [ ] No keys outside the schema's `additionalProperties: false` surface were introduced.
- [ ] `notes` captures anything the user said that didn't fit a field, verbatim.

## Final gate

- [ ] Running `${CLAUDE_PLUGIN_ROOT}/bin/wf-validate-brief sites/<client-slug>/site-brief.json` exits `0` with zero errors and zero warnings. If it exits `1`, fix before declaring the skill complete.
