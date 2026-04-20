# scaffold-site — post-scaffold sanity checklist

Run through this after `wf-create-site` returns exit `0`. Every `[ ]` must be `[x]` before pointing the user at `/website-factory:build-site`. If anything is `no`, fix upstream (brief, plan, starter) and re-run with `--resume`.

## Project directory

- [ ] `<workspace-root>/<client-slug>/` exists.
- [ ] `<workspace-root>/<client-slug>/.website-factory-project.json` exists and parses.
- [ ] Marker `markerVersion` is `"1.0.0"`.
- [ ] Marker `projectSlug` matches the brief's `clientSlug`.
- [ ] Marker `chosenStarter` is one of `astro-brochure`, `astro-sanity`, `sveltekit-business`.
- [ ] Marker `productionArchetype` matches the starter's archetype in [`../../config/archetypes.json`](../../config/archetypes.json).
- [ ] Marker `briefPath` resolves to the brief used.
- [ ] Marker `briefHash` is a 64-char hex SHA-256.

## Workflow status

- [ ] `workflowStatus.createSite` = `complete`.
- [ ] `workflowStatus.copyStarter` = `complete`.
- [ ] `workflowStatus.applyBrief` = `complete`.
- [ ] `workflowStatus.renderManifest` = `complete`.
- [ ] `workflowStatus.smokeCheck` = `complete`.
- [ ] `workflowStatus.build` = `pending`.
- [ ] `workflowStatus.cms` = `pending`.
- [ ] `workflowStatus.qa` = `pending`.
- [ ] `workflowStatus.deploy` = `pending`.

## Starter tree

- [ ] `package.json` present. `name` field equals `<client-slug>-site`.
- [ ] `package.json` has a `scripts.dev` command (smoke-check verifies this).
- [ ] Starter's customization-contract files exist per [`../../starters/<id>/starter.json`](../../starters/) — e.g. `src/content/site.json` for astro-brochure, `src/content/site.fallback.json` for astro-sanity, `src/lib/content/site.fallback.json` for sveltekit-business.
- [ ] Design-tokens file exists at the starter's `designTokens` path (e.g. `src/styles/tokens.css`).
- [ ] No `node_modules/`, `.git/`, `.env`, or other excluded directories were copied.

## Rendered artifacts

- [ ] `site-manifest.json` exists and parses.
- [ ] `content-seed.json` exists and parses.
- [ ] `design-tokens.json` exists and parses.
- [ ] `build-status.md` exists and is non-empty.

## Brief application

- [ ] Site profile has `businessName` from the brief (not the starter default).
- [ ] Nav / CTA / footer reflect the brief's `pagesRequired`, `primaryCTA`, and `legalPages`.
- [ ] Design tokens CSS file contains replaced values for any `brandColors.*` the brief specified; untouched defaults where the brief was silent.
- [ ] `design-tokens.json` flags the right `missingColorAnchors[]` — every anchor not provided by the brief (primary, background, text) should appear.

## Todos

- [ ] `marker.todo[]` is an array (may be empty).
- [ ] Every todo has `{ id, phase, category, summary }` at minimum.
- [ ] `content-home` appears when the brief has a home page and `contentSectionsPerPage.home` is not empty (or default home).
- [ ] Todos tagged `phase: "build"` exist for every page in `brief.pagesRequired` whose sections need authoring.

## History

- [ ] `marker.history[]` contains at least one entry per completed phase: `create-site:begin`, `create-site:complete`, `copy-starter:*`, `apply-brief:*`, `render-manifest:*`, `smoke-check:*`.
- [ ] No `:error` event without a matching follow-up (`:complete` or explicit retry).

## Placeholders

- [ ] `[REPLACE_WITH_*]` tokens remain only where `build-site` is expected to resolve them (body copy, hero headings, service descriptions, legal pages). They should **not** appear in structural fields (`package.json.name`, `site.json.businessName`, design-token values).

## Final gate

- [ ] Running `./bin/wf-smoke-check --project <workspace-root>/<client-slug>` (ad-hoc) exits `0` cleanly. If it exits `1` or `2`, do not point the user at `build-site` — fix first.
