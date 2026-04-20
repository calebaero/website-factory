---
name: archetype-selection
description: "Reference rules for picking one of the three website-factory production archetypes — brochure, editable_brochure, or app_lite — from a site-brief. Auto-load this skill whenever the task involves choosing a stack, picking a starter kit, deciding whether a project needs a CMS/database/auth/payments, or translating a site-brief into a site-plan. Encodes the selection tree, refusal rules, and upgrade/downgrade triggers. Source of truth is config/archetypes.json. Not a user-invocable command."
user-invocable: false
---

# Archetype selection

This skill is the planner's reference for the **production archetype** — how big a machine the project gets. It answers one question: given a site-brief, is this a `brochure`, an `editable_brochure`, or an `app_lite`?

`site-plan.archetype` (business vertical — music-venue, realtor, …) is a **different** field. Don't conflate them.

## The three archetypes at a glance

| Archetype | Stack | CMS | Data | Auth | Payment |
| --- | --- | --- | --- | --- | --- |
| `brochure` | Astro + TS + Tailwind | none (local Markdown/MDX) | no | no | no |
| `editable_brochure` | Astro + TS + Tailwind + Sanity | Sanity (required) | CMS only | no | no |
| `app_lite` | SvelteKit + TS + Tailwind + Supabase | optional Sanity | Supabase (required) | optional (Supabase Auth) | Stripe extension point |

Starters are named `<framework>[-<cms-or-data>]`: `astro-brochure` (shipped), `astro-sanity` (shipped), `sveltekit-business` (shipped). The framework-first name keeps the stack legible even if a starter is later swapped to a new framework major.

Full profiles, allowed/disallowed features, hosting defaults, and stability guarantees live in [`../../config/archetypes.json`](../../config/archetypes.json). Do not duplicate those values — read them.

## Decision tree

Evaluate in order. **First match wins.**

1. **app_lite** — if *any* of the following is true:
   - `requiredFeatures` contains any of: `members-login`, `e-commerce`, `booking`, `donations`.
   - `listingNeeds.enabled === true` AND `listingNeeds.source` ∈ `{ mls-idx, api, scraper }`.
   - `ticketingNeeds.enabled === true` AND `ticketingNeeds.modelsLink` ∈ `{ embed, api }`.
   - `dataComplexity` ∈ `{ relational, user-generated }`.

2. **editable_brochure** — if (1) did not trigger AND *any* of the following is true:
   - `cmsPreference` is not `none`.
   - `contentSource` is `client-provided` AND `pagesRequired.length ≥ 10`.
   - `requiredFeatures` contains `events-calendar`.

3. **brochure** — otherwise.

Every rule has a stable id (`ac-001` … `ac-020`) in [`archetypes.json#selectionRules`](../../config/archetypes.json). When writing the plan's `risks` or `openQuestions`, reference the rule id that triggered the choice so the decision is auditable.

## Feature × archetype support

Do not trust memory — look up the feature in [`../../config/feature-matrix.json`](../../config/feature-matrix.json). Each feature has a `support` block per archetype (`supported`, `supported-with-caveat`, `unsupported`) and an optional `forcesArchetype` field.

Summary of the forcing features:

- Forces `app_lite`: `members-login`, `e-commerce`, `booking`, `donations` (when on-site), feed-driven `listings`, embedded/API `ticketing`.
- Escalates to `editable_brochure` (unless `app_lite` also triggers): `events-calendar`, non-trivial `blog`, any non-`none` `cmsPreference`.
- Neutral (any archetype): `contact-form`, `newsletter-signup`, `gallery`, `map`, `press-kit`, `media-player`, `testimonials`, `faq`, `analytics`, `chat-widget`, `multi-language`, `search` (with caveats).

## Refusal rules

These are hard stops or loud warnings. Full list: [`archetypes.json#refusalRules`](../../config/archetypes.json). The most load-bearing:

- **Block** — `brochure` + any CMS provider other than `none` / `markdown-files`. Upgrade to `editable_brochure`.
- **Block** — `brochure` + any payment/auth feature. Upgrade to `app_lite`.
- **Block** — `editable_brochure` + any payment/auth feature. Upgrade to `app_lite`.
- **Warn** — `editable_brochure` + non-Sanity CMS. The plugin only wires Sanity for this archetype.
- **Warn** — `app_lite` + `dataComplexity = static` and no payment/auth feature. The brief probably wants `editable_brochure`; confirm before scaffolding.
- **Block** — `technologyStackPreference` outside `{ no-preference, astro, sveltekit }`. The plugin does not ship Next/Nuxt/Remix/Hugo/WordPress starters.

When a rule blocks, write a `risks[]` entry with severity `high` and add an `openQuestions[]` entry with `blocking: true` and `phase: "planning"`. Do not silently override the client's preference — surface the mismatch.

## Contract with the rest of the plugin

- Planner reads the brief, runs the decision tree, writes:
  - `site-plan.archetype` — still the business vertical (unchanged).
  - `site-plan.chosenStarter` — one of `astro-brochure` / `astro-sanity` / `sveltekit-business`. Must match [`config/archetypes.json#archetypes.*.starter`](../../config/archetypes.json) — do not invent a name.
  - `site-plan.chosenStack` — fields come from [`config/stack-policies.json`](../../config/stack-policies.json), not inferred.
  - `site-plan.featureFlags` — one boolean per `requiredFeatures` item, enabled only if the chosen archetype supports it.
  - `site-plan.openQuestions` — any `warn`-level refusal rule that fired.
  - `site-plan.risks` — any `block`-level refusal that was overridden by the user.

- Scaffolder reads `chosenStarter` and copies from [`../../starters/<name>/`](../../starters/).

- CMS phase reads `cmsMode.provider` (constrained by archetype).

- QA and deployment phases read per-archetype thresholds from their own configs; those thresholds must stay consistent with [`qa-standards`](../qa-standards/SKILL.md) and [`security-baseline`](../security-baseline/SKILL.md).

## Worked examples

See [`examples.md`](examples.md) for four fully worked selections (music venue, realtor with MLS, portfolio, member-gated community) that show how the rules fire on real briefs.

## Deep reference

See [`reference.md`](reference.md) for:
- Full decision matrix with every rule id and its trigger condition.
- Edge cases the short tree glosses over (e.g. what "non-trivial blog" means).
- The upgrade/downgrade algorithm.
- How to version the config when archetypes change.
