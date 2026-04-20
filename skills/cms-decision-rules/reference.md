# CMS decision — deep reference

## Rule index

| ID | Kind | Condition | Output |
| --- | --- | --- | --- |
| `cms-001` | decision | archetype = `brochure` | `cmsMode = "none"` |
| `cms-002` | decision | archetype = `editable_brochure` | `cmsMode = "sanity"` |
| `cms-003` | decision | archetype = `app_lite` AND editorial content present AND cadence ≠ `"rare"` | `cmsMode = "sanity-plus-supabase"` |
| `cms-004` | decision | archetype = `app_lite`, no editorial content OR cadence = `"rare"` | `cmsMode = "supabase-only"` |
| `cms-rr-001` | refusal | `cmsPreference = "other"` (named non-Sanity CMS) | Refuse; point to standardization. |
| `cms-rr-002` | refusal | `cmsPreference = "sanity"` but archetype = `brochure` | Refuse; upgrade to `editable_brochure`. |
| `cms-rr-003` | refusal | `cmsPreference = "sanity"` but no non-developer-editable content | Refuse; recommend `brochure`. |
| `cms-rr-004` | refusal | `existingContent.cms` ∈ {WordPress, Webflow, Squarespace}-hosted AND client wants to keep the hosted CMS | Refuse; this plugin does not plug into external hosted CMSes. |

## CMS ↔ archetype matrix

|  | `none` | `sanity` | `sanity-plus-supabase` | `supabase-only` |
| --- | --- | --- | --- | --- |
| `brochure`          | ✔ (default) | ✗ | ✗ | ✗ |
| `editable_brochure` | ✗ | ✔ (default) | ✗ | ✗ |
| `app_lite`          | ✔ (rare; no editorial)  | ✗  | ✔ (default if editorial content present) | ✔ (app-first, no editorial) |

Rules:
- `app_lite` with `cmsMode = "none"` is valid but unusual — record an `openQuestions[]` entry confirming no editorial content is planned.
- `editable_brochure` with `cmsMode` other than `"sanity"` is **never valid**. Refuse.

## Editorial-content detector

`cmsMode = "sanity-plus-supabase"` triggers when **any** of these signals are true:
- `requiredFeatures` includes `blog`, `press-kit`, `gallery`, `testimonials`, or `faq`.
- `contentCadence` is `"weekly"` or `"daily"`.
- `editorProfile.roles[]` includes anything other than "admin" / "developer".
- The brief explicitly mentions a non-developer editor.

If `contentCadence = "rare"` and none of the content-type features are enabled, stay on `supabase-only`.

## Migration playbooks

### WordPress → Sanity

1. Export via WordPress WXR (built-in tool).
2. Use Sanity's `@sanity/migrate` helper with a WordPress adapter (community-maintained) to map:
   - `wp:post` → Sanity `post` with rich body converted to Portable Text.
   - `wp:page` → Sanity `page` with a single `richText` section.
   - `wp:category` / `wp:tag` → Sanity `tag` documents.
   - Featured image → Sanity image asset with `alt` preserved.
3. Validate: every slug resolves; every image downloaded; redirects written for any slug change.
4. Plan entry: add `hostingPlan.notes` redirect list for old `/category/...` URLs.

### Webflow → Sanity

1. Webflow "Export CMS" per collection (CSV/JSON).
2. Per-collection mapping is custom — record as an `openQuestions[]` with the collection list.
3. Webflow rich text is HTML; conversion to Portable Text loses custom embeds. Flag a `risks[]` entry severity `medium` for embed loss.

### Markdown files → `brochure`

Trivial: copy files into `/src/content/` in the new repo. Preserve frontmatter. No Sanity.

### Markdown files → `editable_brochure`

1. Use `@sanity/migrate` with a markdown adapter.
2. Map frontmatter → Sanity fields (title, slug, date, author).
3. Body → Portable Text via markdown-to-portable-text converter.
4. Flag any custom frontmatter fields that don't map cleanly as `openQuestions[]`.

### Existing Contentful → Sanity

1. Contentful export → JSON.
2. Sanity import via `@sanity/import` with a mapping script (content types rarely line up 1:1).
3. Realistic effort: 1–3 days depending on content type count. Always flag `risks[]` severity `low`–`medium`.

### Existing Squarespace → anywhere

No machine-readable export for most of Squarespace. Manual re-entry or scripted HTML scrape. Always flag `risks[]` severity `medium` and capture an explicit go/no-go.

## Example `cmsPlan` outputs

### Example 1: `editable_brochure` — music venue with blog and events

```json
{
  "cmsMode": "sanity",
  "contentModel": {
    "sanity": ["siteSettings", "page", "section", "post", "author", "event", "galleryImage", "testimonial", "faqItem"],
    "supabase": []
  },
  "cmsPlan": {
    "studioDeployment": "sanity-hosted",
    "editorSeats": 2,
    "preview": true,
    "migration": null
  }
}
```

### Example 2: `app_lite` — realtor with MLS feed + blog

```json
{
  "cmsMode": "sanity-plus-supabase",
  "contentModel": {
    "sanity": ["siteSettings", "page", "section", "post", "author", "testimonial"],
    "supabase": ["profiles", "listing"]
  },
  "cmsPlan": {
    "studioDeployment": "sanity-hosted",
    "editorSeats": 3,
    "preview": true,
    "migration": null
  }
}
```

Note the listings go in Supabase (MLS feed → ingest → structured rows); posts and marketing pages stay in Sanity.

### Example 3: `app_lite` — members-only community site, no marketing content

```json
{
  "cmsMode": "supabase-only",
  "contentModel": {
    "sanity": [],
    "supabase": ["profiles", "message"]
  },
  "cmsPlan": {
    "studioDeployment": null,
    "editorSeats": 0,
    "preview": false,
    "migration": null
  }
}
```

Home page content is hardcoded in the SvelteKit repo (marketing copy for a single-purpose app). No Sanity.

### Example 4: `brochure` — small portfolio

```json
{
  "cmsMode": "none",
  "contentModel": {
    "sanity": [],
    "supabase": []
  },
  "cmsPlan": {
    "studioDeployment": null,
    "editorSeats": 0,
    "preview": false,
    "migration": null
  }
}
```

## Edge cases

### "We want Sanity but we're a brochure site with one editor who updates text quarterly"

Firing `cms-rr-003` is tempting but probably wrong — quarterly *is* non-developer-editable content. Upgrade to `editable_brochure` (fires `cms-002`). If budget/time strongly disallows a CMS, downgrade to `brochure` explicitly and record an `openQuestions[]` that editor will request developer help for text changes.

### "We want Payload because we self-host everything"

Firing `cms-rr-001` is correct. If the client pushes back, offer the path in the refusal: open a ticket to add a `payload` archetype in a future release. Do not silently bolt Payload onto an Astro starter — the starter contract is Sanity.

### "We need a custom content type — members' dogs"

Ask: does the content type have editors (humans who choose photos and bios for each dog)? Then it's a Sanity `listing` with a `dogs` category tag, or a custom Sanity schema (flag `openQuestions[]`). If it's a user-owned profile each member edits for themselves, it belongs in Supabase (`profiles` with a `pets` JSONB field, or a `pet` table). The litmus test is "who is typing into this box".

### "We're moving from WordPress and we want to keep the admin URL structure"

Fine — add redirects in the plan and in `hostingPlan.notes`. Sanity studio lives at `/studio` (self-hosted) or `<project>.sanity.studio` (default). Never try to mimic `/wp-admin` — confuses security scanners and looks dated.

## Versioning

This skill's rule IDs are stable. If the plugin ever supports a second CMS:
- Add new rules (`cms-005`+), do not renumber.
- Add new refusal rules as needed — alternative CMSes may still be refused on specific archetypes.
- Update `config/archetypes.json` first; this skill reads from there.

## Ownership

CMS selection interacts with:
- Archetype selection: see [`../archetype-selection/SKILL.md`](../archetype-selection/SKILL.md) for the `rr-003` refusal when `cmsPreference = "other"`.
- QA: see [`../qa-standards/SKILL.md`](../qa-standards/SKILL.md) for what QA verifies about the CMS output.
- Security: see [`../security-baseline/SKILL.md`](../security-baseline/SKILL.md) for Sanity CORS config, Supabase RLS, and webhook secret handling.
