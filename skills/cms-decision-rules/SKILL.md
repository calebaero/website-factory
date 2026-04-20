---
name: cms-decision-rules
description: Reference rules for deciding whether a site-plan needs a CMS, which CMS, and how the CMS interacts with Supabase on app_lite. The plugin standardizes on Sanity for editable_brochure and treats alternative CMSes (Contentful, Payload, Strapi, WordPress-headless) as out of scope. Auto-load whenever a task mentions CMS, headless CMS, content model, Sanity, content editing, editorial workflow, page publishing, or "can the client edit this". Not a user-invocable command.
user-invocable: false
---

# CMS decision rules

Purpose: turn the brief's `cmsPreference`, `requiredFeatures`, and content-volume signals into a concrete CMS decision on the site-plan. The answer is never "pick your favorite CMS" — the plugin has opinions, and they are encoded here.

**Source of truth:** [`../../config/archetypes.json`](../../config/archetypes.json) — `cms` block per archetype. This skill explains the rules that govern what gets written into `site-plan.cmsMode`, and how the CMS fits with data (`Supabase`) when both are present.

## Inputs this skill reads

From the **site-brief**:
- `cmsPreference` — enum: `"none" | "sanity" | "other" | "unsure"`.
- `requiredFeatures[]` — features that force a CMS (e.g. `events-calendar`, `blog` at non-trivial cadence).
- `contentCadence` — how often the client will edit content.
- `editorProfile` — who edits (tech comfort, count, roles).
- `existingContent.cms` — is there an existing CMS we must migrate from?

From the **archetype decision** (made by [`../archetype-selection/SKILL.md`](../archetype-selection/SKILL.md)):
- The chosen production archetype (`brochure` / `editable_brochure` / `app_lite`).

## Outputs this skill writes

Into `site-plan`:
- `cmsMode` — enum: `"none" | "sanity" | "sanity-plus-supabase" | "supabase-only"`.
- `contentModel` — Sanity schemas or Supabase tables to provision (high-level list; detail lives in starter kits).
- `risks[]` entries for any mismatched or non-standard choice.
- `openQuestions[]` entries for unresolved editor/workflow gaps.

## Core invariants

1. **`brochure` never has a CMS.** Content lives in Markdown/MDX files in the repo. If the client needs to edit content, the archetype is wrong — upgrade to `editable_brochure`. See [`../archetype-selection/SKILL.md`](../archetype-selection/SKILL.md).
2. **`editable_brochure` always uses Sanity.** Non-Sanity CMS choices are refused at planning time. See `rr-003` in `config/archetypes.json`.
3. **`app_lite` uses Supabase for app data, Sanity only if there is editorial content.** If the site has zero editorial pages (purely app-first), `cmsMode` is `supabase-only`.
4. **Never mix two CMSes.** The plugin does not support Sanity + Contentful, or Sanity + WordPress-headless. One CMS, clear boundary.
5. **When Sanity and Supabase coexist, the line is explicit.** Sanity owns unauthenticated marketing content (posts, pages, media); Supabase owns authenticated/data pages (listings, bookings, user profiles). Never duplicate a record across the two.

## Decision tree

Apply in order. First match wins. Rule IDs (`cms-001`...) are for audit.

1. **`cms-001`** — archetype = `brochure` → `cmsMode = "none"`. Done.
2. **`cms-002`** — archetype = `editable_brochure` → `cmsMode = "sanity"`. Done.
3. **`cms-003`** — archetype = `app_lite` AND `requiredFeatures` includes any of `blog`, `press-kit`, `testimonials`, `faq`, `gallery` AND `contentCadence` is not `"rare"` → `cmsMode = "sanity-plus-supabase"`.
4. **`cms-004`** — archetype = `app_lite` AND none of the above → `cmsMode = "supabase-only"`.

If a rule doesn't match cleanly, that's a bug in archetype selection — re-run that skill. Do not invent a fifth mode.

## Refusal rules

These produce a refusal in the planner's output rather than a plan. Rule IDs (`cms-rr-*`) are stable.

- **`cms-rr-001`** — `cmsPreference = "other"` (client named Contentful, Payload, Strapi, WordPress-headless, etc.). Refuse with a pointer to the rationale: the plugin standardizes on Sanity for editorial workflows and Supabase for app data. Offer to open a scoped ticket to add support in a future release.
- **`cms-rr-002`** — `cmsPreference = "sanity"` but chosen archetype = `brochure`. Refuse — if the client wants Sanity, archetype should be `editable_brochure`. Upgrade or downgrade explicitly; don't bolt Sanity onto a brochure.
- **`cms-rr-003`** — `cmsPreference = "sanity"` but the brief shows zero content that a non-developer would edit (e.g. a single-page landing with a contact form and a map). Refuse — Sanity with one document is waste. Recommend `brochure`.
- **`cms-rr-004`** — Existing content system is WordPress / Webflow / Squarespace and the client wants to keep it. Refuse — this plugin produces its own sites; it does not plug into external hosted CMSes. Point to the migration path (export content, re-import into Sanity).

## Sanity schema baseline (editable_brochure)

The `astro-sanity` starter ships with these Sanity schemas. The planner writes which ones are enabled into `contentModel`:

| Schema | Always on | Feature-gated by | Notes |
| --- | --- | --- | --- |
| `siteSettings` | yes | — | Singleton. Name, logo, nav, footer, social, SEO defaults. |
| `page` | yes | — | Flexible marketing page with section blocks. |
| `section` | yes | — | Block types (hero, feature-grid, cta, quote, logos, richText, mediaEmbed). |
| `post` | conditional | `blog` in features | Article with rich body, author ref, tags, hero image. |
| `author` | conditional | `blog` in features | Name, bio, avatar, social. |
| `event` | conditional | `events-calendar` in features | Dates, venue, offers (deep-link), hero. |
| `listing` | conditional | `listings` in features | Curated listing (not for high-volume feeds — those force `app_lite`). |
| `testimonial` | conditional | `testimonials` in features | Quote, author, role, org. |
| `faqItem` | conditional | `faq` in features | Question, answer (rich text). |
| `galleryImage` | conditional | `gallery` in features | Asset + alt + caption. |
| `pressItem` | conditional | `press-kit` in features | Headline, publication, date, link, pull-quote. |

Do not invent new top-level schemas at planning time. If the brief names a content type not in the table (e.g. "artists", "menu items", "agents"), either:
- Map it to `listing` with a category tag (cheap), **or**
- Flag an `openQuestions[]` entry proposing a custom schema and mark the plan with a `risks[]` entry of severity `low` — starter-kit phase decides.

## Supabase tables baseline (app_lite)

Provisioned by the `sveltekit-business` starter. The planner writes which tables are enabled into `contentModel`:

| Table | Always on | Feature-gated by | Notes |
| --- | --- | --- | --- |
| `profiles` | conditional | `members-login` OR auth-enabled feature | 1:1 with `auth.users`, RLS: self-read/self-update. |
| `event` | conditional | `events-calendar` with live-index feed | Structured event rows with feed-ingest fields. |
| `listing` | conditional | `listings` with feed/MLS source | Structured rows; feed ingest job in starter. |
| `booking` | conditional | `booking` in features | User ↔ resource bookings with RLS. |
| `order` / `order_item` | conditional | `e-commerce` in features | Stripe-backed orders. |
| `donation` | conditional | `donations` in features | Stripe-backed one-off + recurring. |
| `message` | conditional | `contact-form` with persistence | Otherwise form submits to email/webhook only. |

Every enabled table must have a row-level-security policy documented in `hostingPlan.notes`. See [`../security-baseline/SKILL.md`](../security-baseline/SKILL.md).

## Sanity + Supabase boundary (app_lite with editorial content)

When `cmsMode = "sanity-plus-supabase"`:

- **Sanity owns:** homepage, about, pages, blog posts, press, team bios, testimonials, FAQ, navigation, site settings.
- **Supabase owns:** user profiles, bookings, orders, donations, listings (if from a feed), events (if from a feed), any table with per-user rows.
- **Never both:** no Sanity `event` AND Supabase `event` in the same project. Pick based on whether the event list is hand-curated (Sanity) or feed-driven / bookable (Supabase).
- **Cross-references:** a Supabase `listing` can reference a Sanity `author` via an ID string. Sanity never references Supabase (avoids CMS-editor coupling to runtime data).

If the planner can't cleanly place a feature on one side, record an `openQuestions[]` entry with the specific feature and both candidate homes.

## Editor workflow

Information to capture in the plan (`cmsPlan.editorWorkflow`) when `cmsMode` includes Sanity:

- **Studio deployment:** Sanity-hosted (`<project>.sanity.studio`) vs self-hosted under `/studio` path on the production domain. Default: Sanity-hosted. Self-hosted only if the brief's `integrations` lists `studio-embed`.
- **Editor invites:** one admin email (agency) + up to 3 editor seats by default. If `editorProfile` lists more, record as a `risks[]` entry on cost.
- **Preview:** enabled for `page` and `post`. Preview uses a signed URL through the Astro site.
- **Publish flow:** draft → review → publish. Single-approver by default. If the brief mentions multi-step approvals, flag as `openQuestions[]` — the plugin's starter does not ship workflow states.

## Content migration

If `existingContent.cms` is set:

| Source | Supported migration | Plan action |
| --- | --- | --- |
| WordPress | Export posts/pages → Sanity `post` + `page` | Add ingest step to `hostingPlan.notes` |
| Markdown files (existing repo) | Copy into new repo (`brochure`) or ingest into Sanity (`editable_brochure`) | Straightforward; note in plan |
| Webflow | Export CMS collections → Sanity schemas | Likely requires schema extension; flag `openQuestions[]` |
| Squarespace | Manual re-entry or scripted import | Scope-heavy; flag `risks[]` with severity `medium` |
| Contentful | Export JSON → Sanity import script | Feasible; flag `risks[]` with severity `low` |
| Other | Case-by-case | Flag `risks[]` with severity `medium` and an open question |

Never promise a one-click migration. The plan records the migration as a work item, not a freebie.

## What to write into the plan

```json
{
  "cmsMode": "sanity",
  "contentModel": {
    "sanity": ["siteSettings", "page", "section", "post", "author", "event", "testimonial", "faqItem"],
    "supabase": []
  },
  "cmsPlan": {
    "studioDeployment": "sanity-hosted",
    "editorSeats": 3,
    "preview": true,
    "migration": null
  },
  "risks": [
    { "id": "risk-001", "severity": "low", "summary": "Client has 5 editors; default plan covers 3.", "rule": "cms-editor-seats" }
  ],
  "openQuestions": [
    { "id": "q-001", "context": "editorProfile mentions a 'menu items' content type; recommended mapping to `listing` with a 'menu' tag. Confirm or add a custom schema.", "blocking": false }
  ]
}
```

## QA handoff

The QA phase ([`../qa-standards/SKILL.md`](../qa-standards/SKILL.md)) verifies:
- Every Sanity schema listed in `contentModel.sanity` exists in the built studio.
- Every Supabase table listed in `contentModel.supabase` exists and has an RLS policy.
- No duplicate content types across Sanity and Supabase.
- Preview links resolve.

## Deep reference

[`reference.md`](reference.md) — detailed rule index, full CMS ↔ archetype matrix, migration playbooks, example `cmsPlan` outputs for each mode.
