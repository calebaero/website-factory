# Brand system — completeness checklist

Run before declaring `site-plan.designTokens` done. Each item is pass/fail.

## Colors

- [ ] `primary` — concrete hex.
- [ ] `background` — concrete hex.
- [ ] `text` — concrete hex.
- [ ] `muted` — concrete hex.
- [ ] `border` — concrete hex.
- [ ] `accent` — concrete hex.
- [ ] `secondary` — concrete hex (or explicitly null with a justifying note).
- [ ] `text` on `background` contrast ≥ 4.5 : 1 (body).
- [ ] `text` on `background` contrast ≥ 7 : 1 (target AAA; soft-fail with open question if not).
- [ ] `accent` on `background` contrast ≥ 3 : 1.
- [ ] `accent` on `primary` contrast ≥ 3 : 1 (if buttons sit on primary surfaces).
- [ ] `border` on `background` contrast ≥ 1.5 : 1.
- [ ] Any derived value is recorded in `openQuestions[]` or `notes`.

## Typography

- [ ] `heading` — concrete font name.
- [ ] `body` — concrete font name.
- [ ] `mono` — concrete font name if `requiredFeatures` or content implies code/time display, otherwise may be empty.
- [ ] `scale` is one of `compact` / `comfortable` / `spacious`.
- [ ] Font licensing checked: paid foundry fonts used only if the brief/integrations confirm a license.
- [ ] Pair respects `designStyle` register (see [`reference.md`](reference.md) table).
- [ ] At most two typefaces in the pairing (three if `mono` is used). No "kitchen sink" pairings.

## Spacing / Radii / Shadows

- [ ] `spacing` array is populated with ≥ 10 steps in rem, monotonically increasing.
- [ ] `radii` includes at least `sm`, `md`, `lg`, `full`.
- [ ] `shadows` includes at least `sm`, `md`, `lg` — or, for `brutalist`, all three set to flat.
- [ ] Overrides per `designStyle` applied (see [`reference.md`](reference.md)).

## Motion

- [ ] `animationLevel` stored at the plan level (in `featureFlags` or a derived plan field) and propagated to the starter config.
- [ ] `interactiveElements[]` in the plan only contains items consistent with `animationLevel` (e.g. no `parallax` when `subtle`).
- [ ] Reduced-motion handling is explicitly in the scaffold's global CSS — not left for a developer to remember.

## Asset availability

- [ ] `imagesLogoAvailability.logo.status` mapped to a plan action:
  - `provided` → ingestion step (copy to `/public/brand/`).
  - `needs-creation` / `needs-cleanup` → risk entry, severity at least `medium`.
  - `existing-online` → risk entry, severity `low`, with "source" URL recorded.
- [ ] `imagesLogoAvailability.images.status` mapped to a plan action:
  - `provided` / `partial` → ingestion step.
  - `needs-stock` / `needs-shoot` → risk entry and open question on sourcing.
  - `ai-generated` → policy check: does client's industry permit AI imagery?

## Sign-off

- [ ] Every color is a concrete hex. No `null`s.
- [ ] No WCAG AA fail anywhere in the token set.
- [ ] Every derivation has a matching `openQuestions[]` entry or `notes` line.
- [ ] Plan's `risks[]` includes any irreparable contrast problem (with severity `high`) so plan-review sees it.
