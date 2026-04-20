# Site Brief (`site-brief.schema.json`)

The site brief is the canonical intake artifact for `website-factory`. It is the *only* input the planning phase is allowed to read — everything the planner needs must be representable here. Per-client data; never stored as plugin `userConfig`.

- **Schema:** [`schemas/site-brief.schema.json`](../schemas/site-brief.schema.json)
- **Blank template:** [`templates/site-brief.template.json`](../templates/site-brief.template.json)
- **Realistic examples:** [`examples/briefs/music-venue.json`](../examples/briefs/music-venue.json), [`examples/briefs/realtor.json`](../examples/briefs/realtor.json)
- **Contract version:** `briefVersion` = `1.0.0`

> **Stability:** once a field name is published here, it does not change except via a major-version bump of `briefVersion`. Additions are minor-version bumps.

## Conventions

- **File format:** JSON. No YAML / TOML. JSON means the plugin can read, validate, and rewrite briefs with Node built-ins alone.
- **Casing:** top-level keys are `camelCase`; enum values are `kebab-case`; slug fields match `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
- **Colors:** all hex, `#rgb` or `#rrggbb`.
- **Unknown keys at root:** rejected (`additionalProperties: false`). This catches typos. Extension points that need free-form data are explicit (`notes`, `props`, `options`).

## Required vs optional

**Required (11):** `briefVersion`, `businessName`, `businessDescription`, `targetAudience`, `websiteGoal`, `pagesRequired`, `designStyle`, `toneOfVoice`, `technologyStackPreference`, `hostingPlatform`, `publishMode`.

**Optional with useful defaults:** every other field. If omitted, the planner falls back to the default listed in the table below.

### Top-level field reference

| Field | Required | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `briefVersion` | ✓ | string (semver) | `1.0.0` | Must match the contract version this doc describes. |
| `clientSlug` | — | string (kebab-case) | derived from `businessName` | Used as workspace dir name if `projectSlug` is not yet in the plan. |
| `createdAt` | — | ISO-8601 | — | When the brief was captured. |
| `businessName` | ✓ | string (1–200) | — | Public name. |
| `businessDescription` | ✓ | string (10–1000) | — | 1–3 sentences. |
| `targetAudience` | ✓ | string (3–1000) | — | Free-form. |
| `websiteGoal` | ✓ | string (3–500) | — | The single most important outcome. |
| `pagesRequired` | ✓ | array of Page | — | ≥1 item. See [Page](#page). |
| `contentSectionsPerPage` | — | map<slug, string[]> | `{}` | Ordered section ids per page. |
| `brandColors` | — | object | partially filled by planner | See [Brand colors](#brand-colors). |
| `typographyPreferences` | — | object | planner-picked | See [Typography preferences](#typography-preferences). |
| `designStyle` | ✓ | enum | — | See [`designStyle` values](#designstyle). |
| `toneOfVoice` | ✓ | enum | — | See [`toneOfVoice` values](#toneofvoice). |
| `imagesLogoAvailability` | — | object | treated as `needs-creation` / `needs-stock` | See [Images & logo](#images--logo-availability). |
| `requiredFeatures` | — | array of feature enum | `[]` | See [`requiredFeatures` values](#requiredfeatures). |
| `technologyStackPreference` | ✓ | enum | `no-preference` | See [`technologyStackPreference` values](#technologystackpreference). |
| `hostingPlatform` | ✓ | enum | `no-preference` | See [`hostingPlatform` values](#hostingplatform). |
| `animationLevel` | — | enum | `subtle` | `none` / `subtle` / `moderate` / `expressive`. |
| `interactiveElements` | — | array of enum | `[]` | See [`interactiveElements` values](#interactiveelements). |
| `primaryCTA` | — | object | planner-picked from archetype | See [Primary CTA](#primary-cta). |
| `serviceArea` | — | object | `scope: local`, empty regions | See [Service area](#service-area). |
| `seoKeywords` | — | string[] (≤50) | `[]` | Most → least important. |
| `legalPages` | — | array of enum | `[]` | See [`legalPages` values](#legalpages). |
| `integrations` | — | array of Integration | `[]` | See [Integration](#integration). |
| `cmsPreference` | — | enum | `none` | See [`cmsPreference` values](#cmspreference). |
| `contentSource` | — | enum | `client-provided` | See [`contentSource` values](#contentsource). |
| `dataComplexity` | — | enum | `static` | See [`dataComplexity` values](#datacomplexity). |
| `ticketingNeeds` | — | object | `{ enabled: false }` | See [Ticketing needs](#ticketing-needs). |
| `listingNeeds` | — | object | `{ enabled: false }` | See [Listing needs](#listing-needs). |
| `previewOnly` | — | boolean | `false` | If true, never promote past preview. |
| `publishMode` | ✓ | enum | `preview` | Per-brief override of agency `default_publish_mode`. |
| `notes` | — | string (≤4000) | — | Freeform; planner reads, does not parse. |

## Enum value references

### `designStyle`

`minimalist` · `editorial` · `brutalist` · `playful` · `corporate` · `luxury` · `handcrafted` · `tech-futurist` · `warm-organic` · `vintage` · `other`

### `toneOfVoice`

`professional` · `friendly` · `authoritative` · `playful` · `warm` · `bold` · `quiet` · `technical` · `irreverent` · `other`

### `technologyStackPreference`

`no-preference` · `nextjs` · `astro` · `sveltekit` · `nuxt` · `remix` · `hugo` · `eleventy` · `wordpress` · `webflow` · `squarespace` · `other`

### `hostingPlatform`

`no-preference` · `vercel` · `netlify` · `cloudflare` · `aws-amplify` · `github-pages` · `self-hosted` · `wordpress-host` · `other`

### `requiredFeatures`

`contact-form` · `newsletter-signup` · `blog` · `events-calendar` · `gallery` · `booking` · `ticketing` · `listings` · `search` · `map` · `members-login` · `e-commerce` · `donations` · `press-kit` · `media-player` · `testimonials` · `faq` · `multi-language` · `analytics` · `chat-widget`

### `interactiveElements`

`hover-effects` · `scroll-animations` · `parallax` · `video-backgrounds` · `audio-players` · `map-interaction` · `carousels` · `lightbox` · `filter-ui` · `3d` · `sticky-nav` · `dark-mode-toggle`

### `cmsPreference`

`none` · `sanity` · `contentful` · `payload` · `wordpress-headless` · `strapi` · `markdown-files` · `notion` · `airtable` · `directus` · `other`

### `contentSource`

`client-provided` · `ai-drafted` · `copywriter` · `migrated-from-existing` · `mixed`

### `dataComplexity`

`static` · `small-list` · `medium-catalog` · `large-catalog` · `relational` · `user-generated`

### `legalPages`

`privacy-policy` · `terms-of-service` · `cookie-policy` · `accessibility-statement` · `dmca` · `code-of-conduct` · `ada-compliance`

### `publishMode`

`preview` · `staging` · `production`

## Nested objects

### Page

```json
{ "slug": "home", "title": "Home", "purpose": "optional", "priority": "must-have" }
```

- `slug` **required**, kebab-case. Use `home` for the index route.
- `title` **required**.
- `purpose` optional — the planner quotes it into section copy.
- `priority` optional enum: `must-have` (default) · `should-have` · `nice-to-have`.

### Brand colors

```json
{
  "primary": "#1F3A44",
  "secondary": "#F5EFE4",
  "accent": "#C9823B",
  "background": "#FBF8F2",
  "text": "#1C1C1A",
  "neutrals": ["#E7DFCF", "#9B8E78", "#4A5760"],
  "notes": "…"
}
```

All hex. `neutrals` max 8. Any field may be omitted — the planner fills gaps with neutrals that contrast-check against `primary`/`background`.

### Typography preferences

```json
{ "heading": "…", "body": "…", "mono": "", "scale": "comfortable", "notes": "" }
```

- `scale` ∈ `compact` / `comfortable` (default) / `spacious`.

### Images & logo availability

```json
{
  "logo":   { "status": "provided", "source": "…", "formats": ["svg", "png"], "notes": "" },
  "images": { "status": "partial",  "source": "…", "count": 80, "notes": "" },
  "brandGuidelinesUrl": ""
}
```

- `logo.status` ∈ `provided` / `needs-creation` / `needs-cleanup` / `existing-online`.
- `logo.formats` items ∈ `svg` / `png` / `jpg` / `webp` / `pdf` / `eps` / `ai`.
- `images.status` ∈ `provided` / `partial` / `needs-stock` / `needs-shoot` / `ai-generated`.

### Primary CTA

```json
{ "label": "Request a home valuation", "kind": "request-quote", "target": "/sellers#valuation-form" }
```

- `kind` ∈ `contact` / `book` / `buy-tickets` / `call` / `directions` / `subscribe` / `rsvp` / `browse-listings` / `request-quote` / `donate` / `other`.

### Service area

```json
{ "scope": "regional", "regions": ["Asheville, NC", "Western NC"], "notes": "" }
```

- `scope` ∈ `local` / `regional` / `national` / `international` / `online-only`.

### Integration

```json
{
  "service": "dice",
  "purpose": "Primary ticketing — deep-link into DICE event pages.",
  "credentialsOwner": "client",
  "notes": ""
}
```

- `credentialsOwner` ∈ `client` / `agency` / `unknown` (default `unknown`).

### Ticketing needs

```json
{ "enabled": true, "platform": "dice", "modelsLink": "deep-link", "notes": "" }
```

- `platform` ∈ `none` / `eventbrite` / `dice` / `ticketmaster` / `seetickets` / `squarespace-commerce` / `shopify` / `custom` / `other`.
- `modelsLink` is free-form — typical values `deep-link`, `embed`, `api`, `manual-url`.

### Listing needs

```json
{
  "enabled": true,
  "kind": "real-estate",
  "source": "mls-idx",
  "estimatedCount": 120,
  "updateFrequency": "hourly",
  "notes": ""
}
```

- `kind` ∈ `real-estate` / `events` / `venues` / `products` / `services` / `directory` / `other`.
- `source` ∈ `mls-idx` / `manual-cms` / `api` / `csv-import` / `scraper` / `other`.
- `updateFrequency` ∈ `real-time` / `hourly` / `daily` / `weekly` / `manual`.

## Validation

The brief is a standard JSON Schema draft-07 document. Any tool that understands JSON Schema can validate it:

- VS Code: reference `site-brief.schema.json` from the brief's `$schema` key for editor-side validation and autocomplete.
- Ajv, jsonschema (Python), etc. for CI use.

A zero-dependency built-in validator (`scripts/validate-brief.mjs`) is planned as part of the intake phase — it is not yet implemented; once it ships, it will use only Node built-ins.

## Field-naming stability

These names are the plugin's contract. Renaming them is a breaking change and bumps `briefVersion` major:

- `businessName`, `businessDescription`, `targetAudience`, `websiteGoal`
- `pagesRequired`, `contentSectionsPerPage`
- `brandColors`, `typographyPreferences`, `designStyle`, `toneOfVoice`
- `imagesLogoAvailability`, `requiredFeatures`
- `technologyStackPreference`, `hostingPlatform`
- `animationLevel`, `interactiveElements`
- `primaryCTA`, `serviceArea`, `seoKeywords`, `legalPages`
- `integrations`, `cmsPreference`, `contentSource`, `dataComplexity`
- `ticketingNeeds`, `listingNeeds`
- `previewOnly`, `publishMode`, `notes`

Enums may *add* values freely (minor bump); removals or renames are major bumps.
