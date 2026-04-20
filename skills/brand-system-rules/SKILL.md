---
name: brand-system-rules
description: Reference rules for translating a site-brief's brandColors, designStyle, typographyPreferences, and animationLevel into a resolved design-token set on the site-plan. Auto-load whenever a task mentions design tokens, brand colors, typography pairing, contrast ratios, visual style, or motion level. Encodes contrast requirements, palette fill-in rules, typography pairings per designStyle, and animation-level → motion-scale mapping. Not a user-invocable command.
user-invocable: false
---

# Brand system rules

Purpose: turn partial, human-entered brand input into a complete, accessible design-token set. The planner runs this pass; the scaffolded starter consumes the resulting `site-plan.designTokens`.

## Inputs → outputs

**Reads from site-brief:**
- `brandColors` (any subset of `primary`, `secondary`, `accent`, `background`, `text`, `neutrals[]`)
- `typographyPreferences` (`heading`, `body`, `mono`, `scale`, free-form `notes`)
- `designStyle` (enum — see [site-brief.md](../../docs/site-brief.md#designstyle))
- `animationLevel` (`none` / `subtle` / `moderate` / `expressive`)
- `interactiveElements[]`

**Writes to site-plan:**
- `designTokens.colors` — fully populated (`primary`, `secondary`, `accent`, `background`, `text`, `muted`, `border`)
- `designTokens.typography` — `heading`, `body`, optional `mono`, `scale`
- `designTokens.spacing`, `designTokens.radii`, `designTokens.shadows` — per-archetype defaults unless brief overrides

## Core invariants

1. **Contrast is non-negotiable.** WCAG AA is the floor — `text`/`background` body contrast ≥ 4.5:1, `text`/`background` heading contrast ≥ 3:1 (large type). CTA `accent` on `background` ≥ 3:1.
2. **Every output token must be a concrete hex.** The scaffolder will not interpret CSS keywords or HSL.
3. **Missing input → derive, never leave blank.** If the brief omits a color, fill it from the palette generation rules below. Record the derivation in the plan's `risks[]` only if contrast could not be achieved without the client re-picking.
4. **Respect designStyle register.** A `brutalist` site does not get `luxury` typography. The `designStyle → pairing` table in [`reference.md`](reference.md) is the map.
5. **Motion scales from `animationLevel`.** Do not invent new motion levels.

## Palette fill-in algorithm

Given whatever the client supplied:

1. **Required anchors.** `primary`, `background`, and `text` must exist in the plan's output. If any is missing:
   - `background` missing → default to near-white `#FBFAF7` for `warm-organic`/`editorial`/`handcrafted`/`vintage`, `#FFFFFF` for `corporate`/`minimalist`/`tech-futurist`, `#0E0B09` for `brutalist`, pick from `designStyle` table otherwise.
   - `text` missing → pick the near-black/near-white that yields ≥7:1 contrast against `background` (AAA where cheap).
   - `primary` missing → derive from the first hue implied by `designStyle` (see `reference.md` table); if that fails, use `#1F2937` (slate-800).
2. **Accent.** If missing, derive from `primary` by shifting hue 180° and nudging saturation; verify `accent` vs `background` contrast ≥ 3:1. If no single hue satisfies, prefer a warm orange-family accent for `editorial`/`warm-organic`/`handcrafted`, and a cool teal for everything else.
3. **Secondary.** Optional. If missing, mix `primary` with `background` at 50% lightness.
4. **Muted.** Always populated in the output. Mid-gray tuned to `background` (`#6B7280` on light, `#9CA3AF` on dark).
5. **Border.** Always populated. A lighter step of `muted` — aim for 1.5:1 contrast against `background`.
6. **Neutrals.** If the brief supplied fewer than 3 neutrals, fill to 5 steps using `background` → `text` interpolation with even-lightness ticks.

Every filled value must be recorded in the plan's `designTokens.colors` as a concrete hex.

## Typography rules

1. **Pair from designStyle.** Use the pairing table in [`reference.md`](reference.md). Default fallbacks if the brief is empty:
   - `corporate` / `minimalist` / `tech-futurist` → heading: `Inter`, body: `Inter`.
   - `editorial` / `luxury` / `vintage` → heading: a quiet serif (`Fraunces`, `Tiempos Headline`), body: a humanist sans (`Inter`, `Söhne`).
   - `brutalist` → heading: a condensed grotesk or a monospace display, body: a clean grotesk.
   - `playful` / `handcrafted` → heading: a display face with personality, body: a friendly humanist sans.
   - `warm-organic` → heading: a warm serif (`Recoleta`, `GT Alpina`), body: humanist sans.
2. **Respect client wishes.** If the brief names a specific face, use it — do not "improve" the pick. If the named face is license-hostile (e.g. a paid foundry font for a `brochure` client on a tight budget), add an `openQuestions[]` entry asking about licensing, and propose a fallback.
3. **Scale.** `compact` / `comfortable` (default) / `spacious`. Maps to the scaffold's Tailwind config — see `reference.md` for the exact numeric scale.
4. **`mono` is optional.** Only populate if the brief asked for it or the content implies it (showtimes, timestamps, code blocks, etc.).

## Motion & interactivity

- `animationLevel`:
  - `none` → no `prefers-reduced-motion`-overridable transitions longer than 150ms; no scroll-triggered motion.
  - `subtle` (default) → fades, small offsets (≤8px), 200–300ms; no parallax.
  - `moderate` → staged reveals, hovers with scale/color transitions; optional scroll-triggered reveals; no video backgrounds.
  - `expressive` → video backgrounds, parallax, large transforms, audio-reactive effects OK.
- Every level must respect `prefers-reduced-motion: reduce`. No exception.
- `interactiveElements[]` items only go into the plan if supported by the archetype (see [`../archetype-selection/SKILL.md`](../archetype-selection/SKILL.md)) and consistent with `animationLevel` (e.g. don't wire `parallax` when `animationLevel = subtle`).

## Radii, spacing, shadows

Defaults live in [`reference.md`](reference.md). Keyed to `designStyle`:
- `brutalist` → `radii.md = 0`, harder shadows, tighter spacing.
- `luxury` / `editorial` → softer radii, generous spacing, minimal shadows.
- `playful` → rounder radii, bouncier shadows.
- `minimalist` / `corporate` → low radii, subtle shadows, modular spacing.

If the brief overrides any of these explicitly in `notes`, honor it and record as a plan `note`.

## What to write into the plan

```json
{
  "designTokens": {
    "colors": { "primary": "#...", "secondary": "#...", "accent": "#...", "background": "#...", "text": "#...", "muted": "#...", "border": "#..." },
    "typography": { "heading": "Fraunces", "body": "Inter", "mono": "JetBrains Mono", "scale": "comfortable" },
    "spacing": [0, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 12, 16],
    "radii":   { "sm": "0.125rem", "md": "0.375rem", "lg": "0.75rem", "full": "9999px" },
    "shadows": { "sm": "0 1px 2px rgba(0,0,0,.06)", "md": "0 4px 12px rgba(0,0,0,.08)", "lg": "0 10px 30px rgba(0,0,0,.12)" }
  }
}
```

Every field is required to be concrete before scaffolding. Missing fields are a bug in this skill's application — not a "TODO".

## QA handoff

The QA phase ([`../qa-standards/SKILL.md`](../qa-standards/SKILL.md)) re-verifies contrast after the site is built. If a page fails WCAG AA because the planner picked a weak accent, that is a brand-system-rules bug and should be fixed here, not papered over in QA.

## Deep reference

[`reference.md`](reference.md) — designStyle pairing table, spacing/radii/shadow defaults per style, contrast calculation notes, motion-level cheatsheet.

[`checklists.md`](checklists.md) — brand completeness checklist the planner runs before declaring the token set done.
