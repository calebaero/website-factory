# Example workflow — Stillwater Hall (music venue, `editable_brochure`)

End-to-end walkthrough of running `website-factory` against the included [`../briefs/music-venue.json`](../briefs/music-venue.json) brief. Stillwater Hall is a 300-cap independent music venue in Asheville, NC — a realistic small-business site with a moving-target content surface (shows, photos, menus, booking) that the client needs to edit without calling the agency.

> **What this example teaches.** How the archetype selector pushes a music venue to `editable_brochure`, why a `nextjs` preference in the brief doesn't dictate the stack, what CMS seed content looks like for events, and which refusal rules fire on a realistic brief.

## The brief at a glance

- **Business:** Stillwater Hall, 300-capacity listening room + bar + kitchen.
- **Primary goal:** Fill the room on weekends. Drive ticket clicks + booking inquiries.
- **Pages requested:** 8 (home, shows, show detail, venue, food-drink, book, about, contact).
- **Features requested:** `events-calendar`, `ticketing`, `gallery`, `newsletter-signup`, `contact-form`, `media-player`, `map`, `analytics`.
- **Stack preference:** `nextjs` (this will get re-routed).
- **CMS preference:** `sanity`.
- **Ticketing:** DICE — **external deep-link only**. Site must never hold PII or process payment.
- **Brand:** Dark moody warm palette (`#1A1613` primary, `#F4EAD5` secondary, `#E4572E` accent), editorial design style, print-poster feel.
- **Publish mode:** `production`.

The full brief: [`../briefs/music-venue.json`](../briefs/music-venue.json).

## One-command run

```
/website-factory:run examples/briefs/music-venue.json
```

The orchestrator detects a brief (via `briefVersion`) and drives the full pipeline. What follows is a phase-by-phase narration of the happy path.

## Phase walk

### 1. `validate-brief` — clean with one fix

```
/website-factory:validate-brief examples/briefs/music-venue.json --fix
```

The brief is schema-valid. `--fix` normalizes `brandColors.*` to lowercase 6-digit hex (no changes — the brief is already canonical) and confirms `briefVersion` + `createdAt` are present.

Result: `valid`, 0 errors, 0 warnings, 0 fixes applied.

### 2. `plan-site` — `nextjs` preference gets overridden

```
/website-factory:plan-site examples/briefs/music-venue.json
```

Delegates to `site-planner`. Walks the archetype selector:

- **`ac-010`** — `cmsPreference: sanity` + `requiredFeatures` includes `events-calendar` + client will update weekly (inferred from `listingNeeds.updateFrequency = "weekly"`) → **pick `editable_brochure`**.
- **`ac-002`** considered but rejected: ticketing is external-deep-link only (`ticketingNeeds.modelsLink = "deep-link"`), so no persisted payment data → doesn't force `app_lite`.
- **`fc-ticketing`** — `ticketing` is in the editable-brochure's `featureCaveats` as "external deep-link only, via an integration on the event document". Compatible.

The `technologyStackPreference: nextjs` in the brief triggers:

- **`rr-stack-off-archetype`** (warning, not blocker) — "Brief requested Next.js, but the plugin's editable-brochure archetype ships `astro-sanity`. Next.js is not a supported starter. Proceeding with `astro-sanity`; override via `--starter` + `--archetype` only if you intend to deviate from the plugin's supported stack."

Planner writes:

| Artifact | Content highlights |
| --- | --- |
| `site-plan.json` | `archetype: "editable_brochure"`, `chosenStarter: "astro-sanity"`, `cmsChoice: "sanity"`, `hostingPlan.platform: "vercel"`, 8 routes with feature map, QA checklist, risk list (`risk-ticketing-deeplink-only`). Rule citations: `ac-010`, `fc-ticketing`, `cms-006`. |
| `site-map.md` | Route tree with `/shows` + `/shows/[slug]` + `/book` + `/venue` + `/food-drink` etc. |
| `content-model.json` | Sanity document types needed: `siteSettings`, `homePage`, `page`, `eventShow` (new — not in the starter's default 10; plan flags it for add-cms to scaffold), `venue`, `menu`, `teamMember`, `faqItem`, `galleryImage`. Per-page field seeds. |
| `design-tokens.json` | Primary `#1a1613`, secondary `#f4ead5`, accent `#e4572e`, background `#0e0b09`, text `#f4ead5`. Typography: Recoleta Alt / Inter / JetBrains Mono with `comfortable` scale. `designStyle: editorial`, `motionLevel: moderate`. Zero `missingColorAnchors` (brief provided all five). |
| `implementation-backlog.md` | 23 items — hero show module, DICE deep-link helper, photo-day scheduling note, tech-pack download hosting, booker-inquiry Sanity form, and a pin to schedule the room-empty photo day. |

Orchestrator presents the plan. Operator approves. Moving on.

### 3. `scaffold-site` — `astro-sanity` into `~/websites/stillwater-hall/`

```
# Invoked by run. Equivalent stand-alone:
/website-factory:scaffold-site examples/briefs/music-venue.json
```

Runs the full 7-stage pipeline via `bin/wf-create-site`:

```
validate-brief → select-archetype → create-site → copy-starter → apply-brief → render-manifest → smoke-check
```

Copies `starters/astro-sanity/` into `~/websites/stillwater-hall/`. Apply-brief patches:

- `src/content/site.fallback.json` — `business.name` = "Stillwater Hall", `business.tagline` = "Listening-room shows in Asheville.", `nav.primary` = [Home, Shows, Venue, Food & Drink, Book, About, Contact], `cta.primary` = { label: "See this week's shows", href: "/shows", kind: "buy-tickets" }, `toneOfVoice` = "warm", `motionLevel` = "moderate".
- `src/styles/tokens.css` — `--color-primary`, `--color-secondary`, `--color-accent`, `--color-background`, `--color-text`, `--color-ink` rewritten.
- `package.json` — `name` = "stillwater-hall-site".
- `.website-factory-project.json` — marker with `projectSlug: stillwater-hall`, `productionArchetype: editable_brochure`, `chosenStarter: astro-sanity`, `workflowStatus.*` up to `smokeCheck = complete`.
- `marker.todo[]` — one per page (`content-home`, `content-shows`, `content-venue`, …), `brand-logo` flagged `partial` (photo day needed), `brand-images` flagged `partial`, `feature-events-calendar`, `feature-ticketing`, `feature-newsletter-signup`, `feature-gallery`, `feature-media-player`, `feature-map`, `feature-analytics`, `legal-privacy-policy`, `legal-accessibility-statement`.

Smoke check passes. `pnpm install && pnpm build` works offline.

### 4. `build-site` — routes, sections, real copy

```
/website-factory:build-site ~/websites/stillwater-hall
```

Delegates to `frontend-implementer`. Writes:

- `src/pages/index.astro` with hero-next-show + this-week + room-photo-strip + newsletter + primary-cta sections.
- `src/pages/shows/index.astro` with filter-bar + show-grid + subscribe-to-calendar. `src/pages/shows/[slug].astro` dynamic route reading from Sanity when configured, `src/content/events-seed.json` otherwise.
- `src/pages/venue.astro`, `src/pages/food-drink.astro`, `src/pages/book.astro`, `src/pages/about.astro`, `src/pages/contact.astro` with sections from `content-model.json`.
- `src/components/ShowCard.astro`, `src/components/EventsCalendar.astro`, `src/components/DiceLink.astro` (deep-link helper).
- `src/components/SubscribeForm.astro` wired to `PUBLIC_CONTACT_ENDPOINT` (Mailchimp embed URL comes later from `.env`).

Content generation: the brief allows AI drafting on all pages (`contentSource: "mixed"` + `toneOfVoice: "warm"`). The skill writes real body copy for home, venue, about, contact; leaves `[REPLACE_WITH_ROOM_PHOTO_*]` tokens on image references until the photo day.

JSON-LD added: LocalBusiness on `/` (serviceArea.scope = "regional" → LocalBusiness over Organization), BreadcrumbList on every non-home page, Event on each show-detail render (populated from Sanity), FAQPage on `/venue#faq`.

`workflowStatus.build = complete`.

### 5. `add-cms` — Sanity setup + seed documents

```
/website-factory:add-cms ~/websites/stillwater-hall
```

Archetype is `editable_brochure` → route to the Sanity branch. Delegates to `cms-integrator`.

Writes `notes/cms-sanity-setup.md`:

> 1. `cd sanity && pnpm install`
> 2. `pnpm sanity login`
> 3. `pnpm sanity init --create-project "Stillwater Hall" --dataset production` — note the project id it prints.
> 4. Bind `PUBLIC_SANITY_PROJECT_ID` + `PUBLIC_SANITY_DATASET` in Vercel (or your chosen host) — see `.env.preview.example`.
> 5. Mint a read token: `pnpm sanity manage` → API → Tokens → "website-factory read" (Viewer scope). Bind as `SANITY_API_READ_TOKEN` **server-only** — never `PUBLIC_`-prefixed.
> 6. `pnpm sanity dataset import sanity-seed.ndjson production --replace` (see step 7 for the file we wrote for you).
> 7. Add the four `eventShow` records in `sanity-seed.ndjson` — they're placeholder shows you can edit or delete in the studio.

Also writes `sanity-seed.ndjson` with seed documents for `siteSettings`, `homePage`, `venue`, `menu`, 4 `eventShow` (this week's shows — placeholder), 6 `faqItem` (room FAQs — step-free access, load-in details, ADA, coat check, age policy, recording policy), 3 `galleryImage` (placeholders referencing `[REPLACE_WITH_ROOM_PHOTO_*]`).

Since `PUBLIC_SANITY_PROJECT_ID` is still unset, `workflowStatus.cms = "needs-credentials"`. Build still passes because the starter's offline-fallback contract holds — every route renders from `site.fallback.json` + content collections until the CMS is wired.

### 6. `qa-site` — a11y and content hierarchy sweep

```
/website-factory:qa-site ~/websites/stillwater-hall
```

Mechanical half:

- `smoke-check` → clean.
- Token sweep: 6 `[REPLACE_WITH_ROOM_PHOTO_*]` remaining (expected — photo day pending) → `medium` finding.
- Secret sweep → clean.
- `.gitignore` covers `.env*`, `*.pem`, `*.key`.
- `pnpm check` + `pnpm build` → clean.
- `pnpm audit` → 0 high/critical.

Claude review (`qa-auditor`):

- **`qa-a11y-focus-visible`** (medium) — the site header's mobile menu trigger is missing a visible focus ring; every other interactive element has `:focus-visible`. Suggestion: add `focus-visible:ring-2 focus-visible:ring-accent` to the trigger button.
- **`qa-content-placeholder-check`** (medium × 6) — `[REPLACE_WITH_ROOM_PHOTO_*]` tokens on home, venue, gallery. Not critical because alt text + fallback placeholder SVGs render; still flagged to remember the photo day.
- **`qa-seo-jsonld-missing`** (low) — the `/food-drink` page has no structured data. Suggestion: add `Menu` JSON-LD.
- **`qa-sec-sanity-token-scope`** — PASS. `SANITY_API_READ_TOKEN` is referenced only as `import.meta.env.SANITY_API_READ_TOKEN` (server-only), never `PUBLIC_`-prefixed.
- **`qa-cta-form-spam-guard`** — PASS. Booking + contact + newsletter forms all have honeypot + min-fill-time.

Decision: zero `critical`, zero `high` → `pass-with-warnings`.

Writes `qa-report.json` (schema-valid), `qa-report.md` (human-readable), `fix-list.md` (the 6 photo-day tokens + the focus-ring fix + the Menu JSON-LD suggestion).

### 7. `deploy-preview` — Vercel config + preview URL handoff

```
/website-factory:deploy-preview ~/websites/stillwater-hall
```

Host picked from `plan.hostingPlan.platform = vercel` (brief's `hostingPlatform: vercel` confirms). Writes:

- `vercel.json` with CSP extended for `cdn.sanity.io`, `*.api.sanity.io`, `connect.facebook.net` (for Instagram feed), `js.dice.fm`, `open.spotify.com` (for audio previews). HSTS preload, X-Content-Type-Options, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy. `/studio` CSP extended for `*.sanity.io`.
- `public/_headers` mirroring the above for Netlify/CF operators.
- `.env.preview.example`:
  ```
  # Public (safe to prefix with PUBLIC_ — shipped to the browser)
  PUBLIC_SANITY_PROJECT_ID=     # required — fill after sanity init
  PUBLIC_SANITY_DATASET=production
  PUBLIC_CONTACT_ENDPOINT=      # Mailchimp embed URL
  PUBLIC_PLAUSIBLE_DOMAIN=stillwaterhall.com

  # Server-only (DO NOT prefix with PUBLIC_)
  SANITY_API_READ_TOKEN=        # Viewer-scope token; required for ISR
  ```
- `notes/deploy-vercel-setup.md` walking the operator through `vercel link`, `vercel env add` for each var, and `vercel deploy` for the preview URL.
- `notes/deploy-summary.md` with a "PREVIEW URL: (fill in)" placeholder.

`workflowStatus.deploy = "needs-credentials"` (Sanity vars still unbound). `run` stops with:

```
Preview config written. Bind PUBLIC_SANITY_PROJECT_ID + PUBLIC_SANITY_DATASET + SANITY_API_READ_TOKEN + PUBLIC_CONTACT_ENDPOINT in Vercel (see notes/deploy-vercel-setup.md), run `vercel deploy`, paste the resulting URL into notes/deploy-summary.md, then re-run `/website-factory:run ~/websites/stillwater-hall` to continue.
```

### Operator action (outside the plugin)

1. Runs `cd sanity && pnpm sanity login && pnpm sanity init …` per the CMS setup doc.
2. Runs `pnpm sanity dataset import sanity-seed.ndjson production --replace`.
3. Schedules the photo day; takes 4 room-empty shots.
4. Replaces `[REPLACE_WITH_ROOM_PHOTO_*]` tokens in `src/content/site.fallback.json` with real asset paths, or uploads them to Sanity and references via `galleryImage`.
5. Binds `PUBLIC_SANITY_*`, `SANITY_API_READ_TOKEN`, `PUBLIC_CONTACT_ENDPOINT`, `PUBLIC_PLAUSIBLE_DOMAIN` in Vercel.
6. `vercel deploy` — preview URL `https://stillwater-hall-<hash>.vercel.app` returned.
7. Updates `notes/deploy-summary.md` with the URL.

### Resume — `workflowStatus.deploy` flips to `preview-ready`

```
/website-factory:run ~/websites/stillwater-hall
```

Orchestrator re-reads the marker. `deploy` now resolves to `preview-ready` (operator pasted the URL). Everything earlier is `complete` / `pass-with-warnings`. No phases to run — orchestrator reports:

```
Preview ready on vercel. See notes/deploy-summary.md. Re-run with --publish when the client has approved.
```

### 8. `publish-site` — confirmation-gated promote

```
/website-factory:run ~/websites/stillwater-hall --publish
```

Orchestrator hits `publish-site`. The skill refuses unless every gate passes:

- `qa.status = pass-with-warnings` → OK.
- `notes/deploy-summary.md` has a reachable URL → OK (operator typed "yes" when asked to confirm the URL resolves).
- `workflowStatus.deploy = preview-ready` → OK.
- `marker.deployHost = vercel` matches `plan.hostingPlan.platform` → OK.
- Operator types the confirmation phrase exactly:
  ```
  publish stillwater-hall to production
  ```

Writes `notes/publish-runbook.md` (step-by-step: promote command, DNS swap, post-launch checks), `notes/publish-checklist.md` (the human-facing pre-launch punch list), and after the operator runs the promote command + confirms in-conversation, `notes/publish-summary.md`.

`workflowStatus.publish = "published"`. `workflowStatus.run = "published"`. Site is live at `https://stillwaterhall.com`.

Run log's final block:

```
## Latest run — 2026-04-19T16:42:11-04:00

Input: ~/websites/stillwater-hall
Phase plan: publish-site
Flags: --publish

| Phase | Outcome | Duration | Notes |
| --- | --- | --- | --- |
| publish-site | published | 4m 21s | confirmation phrase cleared; vercel promote ok |

**Run status:** `published`
**Next step:** Live at https://stillwaterhall.com. See notes/publish-summary.md.
```

## What was hard on this one

1. **`technologyStackPreference: nextjs` in the brief.** The plugin doesn't support Next.js as a starter. `rr-stack-off-archetype` is a warning, not a blocker — it surfaces the discrepancy and proceeds with `astro-sanity`. If the client is insistent on Next.js, that's a signal to either build outside the factory or to propose a new archetype in `plugin-roadmap.md`.
2. **The photo day.** Six `[REPLACE_WITH_ROOM_PHOTO_*]` tokens survived into QA. The `pass-with-warnings` status allowed the pipeline to continue; the operator resolved them before `publish-site`.
3. **External ticketing.** DICE deep-links only — no PII, no payment processing on the site. `plan-site` flagged `risk-ticketing-deeplink-only` to make the boundary explicit. `cms-integrator` wired an integration field on `eventShow` documents so the booker can paste a DICE URL per show.
4. **The `/food-drink` JSON-LD gap.** A `Menu` structured-data block was missing. Not blocking, but a fix-list item. Operator can add it before publish or the next content update.

## Takeaways

- **Archetype selection beats stack preference.** The brief said Next.js; the plugin said Astro + Sanity, explained why, and shipped. Stack discipline is the point.
- **Offline fallback is load-bearing.** The site built + passed QA + deployed a preview with zero Sanity credentials. That lets the agency hand the preview to the client without also handing over CMS access.
- **The confirmation phrase stops the auto-pipeline.** `run --publish` still waited for a human to type `publish stillwater-hall to production`. That's the only gate between "preview approved" and "live".

## Related

- [`../briefs/music-venue.json`](../briefs/music-venue.json) — the source brief.
- [`../../docs/usage.md`](../../docs/usage.md) — happy-path narrative.
- [`../../docs/workflows.md#branch-2--editable_brochure`](../../docs/workflows.md#branch-2--editable_brochure) — archetype-specific rules.
- [`../../starters/astro-sanity/README.md`](../../starters/astro-sanity/README.md) — the starter's full contract.
- [`realtor.md`](realtor.md) — `app_lite` companion walkthrough.
