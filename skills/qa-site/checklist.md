# qa-site — pre-handoff checklist

Run through this before writing `qa-report.md` and updating `workflowStatus.qa`. Missing an item falsifies the report.

## Upstream state

- [ ] `workflowStatus.build = "complete"`.
- [ ] For editable_brochure / app_lite: `workflowStatus.cms` is one of `complete`, `needs-credentials`, `skipped`. If `pending` or `failed`, point at `/website-factory:add-cms` and stop.
- [ ] Plan at `sites/<slug>/site-plan.json` was read (if present); its `qaChecklist[]` was honoured.

## Inputs loaded

- [ ] Marker, site-manifest, content-seed, design-tokens all parsed.
- [ ] Brief at `marker.briefPath` parsed.
- [ ] Starter manifest at `starters/<chosenStarter>/starter.json` parsed.
- [ ] Previous `qa-report.json` (if present) loaded so overrides can carry forward.

## Mechanical checks run

- [ ] `wf-smoke-check` ran; result captured.
- [ ] Token sweep completed; any hits recorded as findings.
- [ ] Secret sweep completed; any hits recorded as critical findings.
- [ ] `.gitignore` audit completed.
- [ ] `pnpm check` ran (or skip noted with reason).
- [ ] `pnpm build` ran (or skip noted with reason).
- [ ] `pnpm audit --prod` ran (or skip noted with reason).

## Claude review performed

- [ ] Accessibility: landmarks, headings, form labels, button/link names, alt text, focus indicator, motion, contrast.
- [ ] Content hierarchy: title + description per route; canonical; OG/Twitter; heading ladder; CTA reachability.
- [ ] SEO: sitemap, structured data, keyword coverage, internal linking.
- [ ] Conversion paths: CTA clarity, contact path, form friction, trust signals, legal reachability, feature flag coverage.
- [ ] Security (static): `.env.example` coverage, CSP declaration, form anti-spam, Supabase RLS (if app_lite), Stripe webhook verification (if payments), Sanity CORS guidance (if editable_brochure).

## Report artifacts

- [ ] `qa-report.json` written with every finding assigned a stable rule id from [`../qa-standards/SKILL.md#rule-ids`](../qa-standards/SKILL.md#rule-ids) or [`../security-baseline/SKILL.md#refusal-rules`](../security-baseline/SKILL.md#refusal-rules).
- [ ] `qa-report.md` rendered from the JSON; all four severity sections present (even if empty).
- [ ] Skipped checks have their own section in both JSON and markdown.
- [ ] `fix-list.md` written with owner grouping; every high/medium/critical finding appears as a checkbox item.

## Summary status

- [ ] `summary.status` chosen per rule:
  - `fail` if any `critical`, OR any `high` without a matching entry in `qa-report.overrides[]`.
  - `pass-with-warnings` if only `medium` / `low`.
  - `pass` if zero findings.
- [ ] `marker.workflowStatus.qa` mirrors `summary.status`.

## Marker

- [ ] Every finding severity ≥ `medium` has a corresponding todo entry (`id = "qa-<finding-id>"`).
- [ ] Prior qa-* todos that no longer have matching findings are dropped.
- [ ] History entry appended.
- [ ] `updatedAt` now.

## Next-step guidance

- [ ] Exactly one next-step line printed to the user, matching the decision status.
