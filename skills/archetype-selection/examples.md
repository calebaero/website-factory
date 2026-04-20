# Archetype selection — worked examples

Four full briefs run through the decision tree. Each shows which rule fired, which refusal rules (if any), and the resulting `chosenStarter`.

## Example 1 — Small music venue (Stillwater Hall)

Reference brief: [`../../examples/briefs/music-venue.json`](../../examples/briefs/music-venue.json).

**Signals:**
- `requiredFeatures`: `events-calendar`, `ticketing`, `gallery`, `newsletter-signup`, `contact-form`, `media-player`, `map`, `analytics`.
- `ticketingNeeds`: `enabled: true`, `platform: dice`, `modelsLink: deep-link`.
- `cmsPreference`: `sanity`.
- `dataComplexity`: `medium-catalog`.
- `listingNeeds`: `enabled: true`, `kind: events`, `source: manual-cms`.

**Tree walk:**
1. `ac-001` — none of the app_lite-forcing features are present. Skip.
2. `ac-002` — `listingNeeds.source = manual-cms` is not feed-driven. Skip.
3. `ac-003` — `ticketingNeeds.modelsLink = deep-link` is not `embed`/`api`. Skip.
4. `ac-004` — `dataComplexity = medium-catalog`, not `relational`/`user-generated`. Skip.
5. `ac-010` — `cmsPreference = sanity` ≠ `none`. **Match → `editable_brochure`**.

**Refusal rules:** none fire. `cmsPreference = sanity` is the sanctioned choice.

**Result:**
- `chosenStarter = astro-sanity`.
- `featureFlags`: everything in `requiredFeatures` is supported on `editable_brochure` (see [`feature-matrix.json`](../../config/feature-matrix.json)). All true.
- Ticketing: deep-link per-show — no Stripe extension needed.

**Moral:** small music venues almost always land on `editable_brochure`, not `app_lite`. The common mistake is to upgrade for "ticketing" without checking `modelsLink`.

---

## Example 2 — Realtor with MLS/IDX (Harbor & Vale)

Reference brief: [`../../examples/briefs/realtor.json`](../../examples/briefs/realtor.json).

**Signals:**
- `requiredFeatures`: `listings`, `search`, `map`, `contact-form`, `blog`, `newsletter-signup`, `testimonials`, `analytics`.
- `listingNeeds`: `enabled: true`, `kind: real-estate`, `source: mls-idx`, `updateFrequency: hourly`.
- `cmsPreference`: `payload`.
- `dataComplexity`: `relational`.

**Tree walk:**
1. `ac-001` — no payment/auth feature. Skip.
2. `ac-002` — `listingNeeds.source = mls-idx` is in the feed-driven set. **Match → `app_lite`**.

**Refusal rules:**
- `rr-003` does not apply (warn is scoped to `editable_brochure`).
- `editable_brochure` + Payload would have warned, but we're on `app_lite`.
- On `app_lite`, `cmsPreferenceIn [contentful, payload, wordpress-headless, strapi, notion, airtable, directus]` fires `fc-004` (stack-policies.json) as a **warn**. The planner must ask: "We can wire Sanity alongside Supabase for marketing pages. Payload is not wired — switch to Sanity, or keep Payload outside the starter and integrate manually?"

**Result:**
- `chosenStarter = sveltekit-business`.
- `featureFlags`: all listed features true. `listings` goes through Supabase with a scheduled MLS ingester.
- `openQuestions[]` includes the `fc-004` warn — blocking at plan-review time, not scaffold.
- `risks[]` includes "MLS/IDX compliance — disclaimers and data-use rules per the local MLS" (severity `medium`, owner `agency`).

**Moral:** feed-driven listings force `app_lite` regardless of CMS preference. The CMS question becomes a separate open question, not a blocker.

---

## Example 3 — Portfolio / small studio site

**Signals:** (sketched brief)
- `requiredFeatures`: `contact-form`, `newsletter-signup`, `gallery`, `analytics`.
- `pagesRequired`: `home`, `about`, `work`, `contact` (4 pages).
- `cmsPreference`: `none`.
- `contentSource`: `client-provided`.
- `dataComplexity`: `static`.
- No ticketing, no listings, no auth, no payment.

**Tree walk:**
1. `ac-001` to `ac-004` — nothing triggers.
2. `ac-010` — `cmsPreference = none`. Skip.
3. `ac-011` — `pagesRequired.length = 4` < 10. Skip.
4. `ac-012` — no `events-calendar`. Skip.
5. `ac-020` — **Match → `brochure`**.

**Refusal rules:** none fire.

**Result:**
- `chosenStarter = astro-brochure`.
- Simple, fast, static. Client edits via PRs or asks the agency to update.
- `featureFlags`: all requested features supported.

**Moral:** the default floor exists on purpose. Not every project needs a CMS.

---

## Example 4 — Member-gated community site

**Signals:** (sketched brief)
- `requiredFeatures`: `members-login`, `blog`, `newsletter-signup`, `contact-form`, `analytics`, `multi-language`.
- `pagesRequired`: 12 public pages + a members area.
- `cmsPreference`: `sanity`.
- `contentSource`: `mixed`.
- `dataComplexity`: `user-generated`.

**Tree walk:**
1. `ac-001` — `requiredFeatures` includes `members-login`. **Match → `app_lite`**.

**Refusal rules:** no blocks. `app_lite` + Sanity is explicitly allowed (Sanity sits alongside Supabase).

**Result:**
- `chosenStarter = sveltekit-business`.
- `featureFlags`: all true.
- `cmsMode.provider = sanity`, `studioLocation = embedded`. Marketing content in Sanity; members data in Supabase with RLS.
- `risks[]`: "Member-gated data must have RLS policies reviewed before production" (severity `high`, owner `agency`).

**Moral:** `app_lite` + Sanity is a valid combo. Don't force a choice between a CMS and an app — the two solve different problems on this archetype.

---

## Common mis-picks (avoid)

- **Ticketing ≠ `app_lite`.** Deep-link ticketing is fine on `brochure`/`editable_brochure`.
- **Events calendar ≠ `app_lite`.** Events belong on `editable_brochure` unless they come from a live API.
- **Big page count ≠ `app_lite`.** Lots of pages → `editable_brochure` (CMS), not an app.
- **Client wants "a blog" ≠ `app_lite`.** Blogs are supported everywhere; the question is who edits them.
- **Client wants "search" ≠ `app_lite`.** Pagefind (static index) handles search fine on `brochure`/`editable_brochure`.
