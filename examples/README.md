# examples/

Illustrative, realistic runs of the factory pipeline — real briefs + end-to-end narrative walkthroughs of what the plugin produces on each archetype.

These are **reference material**, not test fixtures. Schema-driven tests live in [`../tests/`](../tests/) and use [`../tests/fixtures/`](../tests/fixtures/).

## Layout

```
examples/
├── README.md                   ← this file
├── briefs/                     ← realistic intake JSON
│   ├── music-venue.json        ← Stillwater Hall (editable_brochure signals)
│   └── realtor.json            ← Harbor & Vale Realty (app_lite signals)
└── workflows/                  ← phase-by-phase narrative of running each brief
    ├── music-venue.md          ← editable_brochure end-to-end
    └── realtor.md              ← app_lite end-to-end
```

## Briefs

Both briefs are schema-valid against [`../schemas/site-brief.schema.json`](../schemas/site-brief.schema.json) and come from realistic-but-fictional clients. They deliberately carry signals that exercise the selector + refusal rules.

- [`briefs/music-venue.json`](briefs/music-venue.json) — Stillwater Hall, a 300-cap independent music venue. Signals: `requiredFeatures` includes `events-calendar` + `ticketing`, `cmsPreference: sanity`, `listingNeeds.updateFrequency: weekly`, `ticketingNeeds.modelsLink: deep-link`, `publishMode: production`. Selector lands on `editable_brochure` via `ac-010`.
- [`briefs/realtor.json`](briefs/realtor.json) — Harbor & Vale Realty, a two-broker boutique on the Oregon coast. Signals: `listingNeeds.source: mls-idx`, `dataComplexity: relational`, `technologyStackPreference: nextjs` (will be overridden), `cmsPreference: payload` (will be overridden), `publishMode: staging`. Selector lands on `app_lite` via `ac-002`.

## Workflow walkthroughs

Each walkthrough mirrors the structure of the other so operators can see the same pipeline from two archetype perspectives. Both are long-form — pick the one closest to the project you're scoping.

- [`workflows/music-venue.md`](workflows/music-venue.md) — **`editable_brochure`** walkthrough. Shows the `nextjs → astro-sanity` override via `rr-stack-off-archetype`, Sanity seed NDJSON generation, DICE deep-link ticketing as `risk-ticketing-deeplink-only`, offline-fallback QA path, a `pass-with-warnings` run with 6 surviving `[REPLACE_WITH_ROOM_PHOTO_*]` tokens, and a full `publish stillwater-hall to production` confirmation.
- [`workflows/realtor.md`](workflows/realtor.md) — **`app_lite`** walkthrough. Shows the double-override case (`nextjs` stack + `payload` CMS), Supabase migration with RLS for `listings` / `neighborhoods` / `pages` / `inquiries`, hybrid Sanity/Supabase boundary, MLS/IDX adapter wiring as operator territory, `qa-compliance-idx-disclaimer` check, `publishMode: staging` stopping the orchestrator at preview-ready, and the later `publish harbor-and-vale to production` invocation.

## How these get used

- By operators: as a pre-run sanity check — read the walkthrough for the archetype that matches the brief you're about to run. Reality rarely deviates far from what's narrated.
- By contributors: as a specification for skills. If a skill's behavior drifts from what the walkthrough says it does, one of the two has to change; start by asking which is right.
- By the planner: as a forcing function for narrative clarity. A walkthrough that can't be written fluently for a new archetype is an archetype that isn't ready to ship.

## Related

- [`../docs/usage.md`](../docs/usage.md) — the generic happy-path narrative (no specific brief).
- [`../docs/workflows.md`](../docs/workflows.md) — per-archetype branch walkthrough at the concept level.
- [`../docs/site-brief.md`](../docs/site-brief.md) — field reference for `briefs/*.json`.
- [`../docs/plugin-components.md#examples-examples`](../docs/plugin-components.md#examples-examples) — the plugin-component taxonomy entry.
