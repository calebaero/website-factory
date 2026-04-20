# Archetype selection — deep reference

## Rule index

Every rule has an id. Planner output (`risks`, `openQuestions`) must reference ids so a human review can trace the decision.

### Selection rules (`ac-*`)

| Id | Priority | Target archetype | Trigger |
| --- | --- | --- | --- |
| `ac-001` | 10 | `app_lite` | `requiredFeatures` ∩ `{ members-login, e-commerce, donations, booking }` ≠ ∅ |
| `ac-002` | 10 | `app_lite` | `listingNeeds.enabled` AND `listingNeeds.source` ∈ `{ mls-idx, api, scraper }` |
| `ac-003` | 10 | `app_lite` | `ticketingNeeds.enabled` AND `ticketingNeeds.modelsLink` ∈ `{ embed, api }` |
| `ac-004` | 10 | `app_lite` | `dataComplexity` ∈ `{ relational, user-generated }` |
| `ac-010` | 20 | `editable_brochure` | `cmsPreference !== 'none'` AND no `ac-00x` fired |
| `ac-011` | 20 | `editable_brochure` | `contentSource === 'client-provided'` AND `pagesRequired.length ≥ 10` AND no `ac-00x` fired |
| `ac-012` | 20 | `editable_brochure` | `requiredFeatures` includes `events-calendar` AND no `ac-00x` fired |
| `ac-020` | 30 | `brochure` | default floor — no other rule fired |

Lower priority = higher precedence. Within the same priority tier, any match selects the archetype (all tier-10 rules target `app_lite`, so order among them is moot).

### Refusal rules (`rr-*`)

| Id | Severity | Match | Action |
| --- | --- | --- | --- |
| `rr-001` | block | `brochure` + on-site payment/auth feature | Upgrade to `app_lite`; block scaffold |
| `rr-002` | block | `brochure` + hosted CMS preference | Upgrade to `editable_brochure`; block scaffold |
| `rr-003` | warn  | `editable_brochure` + non-Sanity CMS preference | Surface as blocking open question |
| `rr-004` | block | `editable_brochure` + payment/auth feature | Upgrade to `app_lite`; block scaffold |
| `rr-005` | warn  | `app_lite` chosen but brief has no data/auth/payment need | Confirm with user before provisioning Supabase/Stripe |
| `rr-006` | block | `technologyStackPreference` outside `{ no-preference, astro, sveltekit }` | Explain the two sanctioned stacks; block until resolved |

## Edge cases

### "Non-trivial blog"

A blog is *not* archetype-forcing on its own — `brochure` supports MDX blogs. But `ac-011` (client-provided content, ≥10 pages) will usually trigger `editable_brochure` once a blog is real. Heuristic: if the brief mentions "monthly", "weekly", or "regular cadence" for posts, treat that as `contentSource = client-provided` even if the field says `mixed`.

### Blog + events-calendar + no other app needs

- `ac-012` triggers `editable_brochure`.
- Do not upgrade to `app_lite` just for events. Events on `editable_brochure` are Sanity documents with static rebuilds; that is the sanctioned path.

### Ticketing

`ticketingNeeds.modelsLink` drives this:
- `deep-link` or `manual-url` → any archetype can handle it (external link out).
- `embed` or `api` → forces `app_lite` (server-side integration).

`brochure` with deep-link ticketing is fine. The common mistake is assuming a music venue needs `app_lite`; usually it does not — DICE/Eventbrite deep-links work on `editable_brochure` and often on `brochure`.

### Listings

`listingNeeds.source`:
- `manual-cms` → `editable_brochure` (CMS-curated).
- `csv-import` → `editable_brochure` if the import is one-off, `app_lite` if recurring.
- `mls-idx` / `api` / `scraper` → `app_lite` (feed ingestion).

### `cmsPreference` other than Sanity

Only Sanity is wired in `editable_brochure`. If the brief asks for Contentful/Payload/WP-headless/etc., the planner must:
1. Fire `rr-003` (warn).
2. Write an `openQuestions[]` entry: "Switch to Sanity, or upgrade to `app_lite` so Sanity can sit alongside Supabase?".
3. Mark the question `blocking: true`, `phase: "planning"`.

Never silently substitute — the client chose a CMS for a reason, and the plugin's Sanity-only constraint is a plugin constraint, not a client constraint.

### `app_lite` without real need

If the decision tree lands on `app_lite` only because someone pre-ticked a feature they don't actually want (common with "members-login" on brochure-shaped briefs), fire `rr-005` and ask: "Do you actually need member accounts, or was this ticked speculatively?" If they drop the feature, re-run the tree — usually lands on `editable_brochure`.

## Upgrade / downgrade algorithm

1. Run the decision tree; tentative archetype `A`.
2. Evaluate all refusal rules; collect `block` and `warn` hits.
3. For each `block`:
   - If the rule's message proposes an upgrade path (`brochure → editable_brochure` or `→ app_lite`), and the brief's fields would accept it (e.g. client's `hostingPlatform` is compatible), set tentative archetype to the upgraded one and re-evaluate.
   - Otherwise, leave archetype at `A` and record a high-severity risk; do not scaffold.
4. For each `warn`:
   - Record an `openQuestions[]` entry; do not automatically change the archetype.
5. Final archetype is whichever survives the loop. Planner writes `chosenStarter` from `archetypes.json`.

The loop is bounded by the three-archetype ladder: `brochure → editable_brochure → app_lite`. Never downgrade automatically; only upgrade.

## Versioning

`config/archetypes.json` has its own `version` field. Any of the following is a major bump:
- Adding or removing an archetype.
- Renaming an archetype id.
- Changing which features are allowed/disallowed on an existing archetype.
- Changing the stack on an existing archetype.

Adding a new selection or refusal rule is a minor bump. Adjusting a rule's message or priority number is a patch bump.

When the config bumps major, `site-plan`'s `planVersion` does not have to bump unless the plan's *shape* changed. But scaffolding code that reads archetypes must check `version` and refuse unknown majors.
