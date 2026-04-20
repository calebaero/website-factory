# Brand system — deep reference

## `designStyle` pairing table

Default type pairing, palette bias, and radii when the brief doesn't specify.

| designStyle | Heading font (default) | Body font (default) | Hue bias | Radii | Shadow feel |
| --- | --- | --- | --- | --- | --- |
| `minimalist`    | Inter                  | Inter             | Neutral / grayscale        | 0–0.25rem | None-to-subtle |
| `editorial`     | Fraunces / Tiempos     | Inter / Söhne     | Warm neutrals + one accent | 0.25rem   | Subtle |
| `brutalist`     | IBM Plex Mono Display  | IBM Plex Sans     | High-contrast mono + one loud accent | 0 | Hard edges / flat |
| `playful`       | Fraunces (wonky) / DM Serif Display | Inter / DM Sans | Saturated, multi-hue | 0.75–1rem | Bouncy drop-shadow |
| `corporate`     | Inter                  | Inter             | Blue-cool or slate          | 0.25rem   | Subtle elevation |
| `luxury`        | GT Alpina / Tiempos    | Söhne / Inter     | Deep warm (oxblood, ink)    | 0–0.125rem | Flat / minimal |
| `handcrafted`   | Recoleta / Larken      | Inter / Söhne     | Warm earth tones            | 0.375rem  | Soft, diffuse |
| `tech-futurist` | Söhne Mono / JetBrains Mono | Inter / Söhne | Cool blues + neon accent    | 0.125rem  | Subtle glow allowed |
| `warm-organic`  | Fraunces / Recoleta    | Inter             | Terracotta, moss, cream     | 0.5rem    | Soft |
| `vintage`       | Recoleta / Gambetta    | Inter / Söhne     | Muted warm, cream paper     | 0.125rem  | Letterpress-feel subtle |
| `other`         | (ask)                  | (ask)             | (ask)                       | 0.25rem   | Subtle |

## Default palettes per designStyle

Used only when the brief supplies nothing and the planner must synthesize. All values are starting points — client review required.

| designStyle | primary | background | text | accent |
| --- | --- | --- | --- | --- |
| `minimalist`    | `#111111` | `#FFFFFF` | `#111111` | `#2563EB` |
| `editorial`     | `#1F2937` | `#FBFAF7` | `#1A1A1A` | `#C2410C` |
| `brutalist`     | `#000000` | `#FFFF00` | `#000000` | `#FF0040` |
| `playful`       | `#2E1065` | `#FFF9F0` | `#1F1B2E` | `#F59E0B` |
| `corporate`     | `#1E3A8A` | `#FFFFFF` | `#0F172A` | `#2563EB` |
| `luxury`        | `#1A1A1A` | `#F5EFE4` | `#1A1A1A` | `#9A6B3F` |
| `handcrafted`   | `#3F2E1E` | `#F8F1E7` | `#2A1F14` | `#C0622D` |
| `tech-futurist` | `#0B1220` | `#0B1220` | `#E6EDF7` | `#22D3EE` |
| `warm-organic`  | `#2E3A2F` | `#FBF7EE` | `#1F261F` | `#C9823B` |
| `vintage`       | `#3B2D20` | `#F3ECDC` | `#2B2016` | `#9A5836` |

If `designStyle = tech-futurist`, the scheme is dark by default; flip `text` and `background` if the brief explicitly asks for light.

## Typography scale

Maps `typographyPreferences.scale` to the Tailwind-compatible size set the scaffold ships:

| scale | base font-size | h1 | h2 | h3 | body leading |
| --- | --- | --- | --- | --- | --- |
| `compact`     | 15px | 2.25rem | 1.75rem | 1.375rem | 1.5 |
| `comfortable` (default) | 16px | 2.5rem  | 2rem    | 1.5rem   | 1.6 |
| `spacious`    | 17px | 2.75rem | 2.125rem| 1.625rem | 1.7 |

## Spacing scale (rem)

Default for all styles, unless `designStyle = luxury` or `editorial` (which use +1 step at the large end):

```
[0, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 12, 16]
```

`luxury` / `editorial`:

```
[0, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24]
```

## Radii

```
{ "sm": "0.125rem", "md": "0.375rem", "lg": "0.75rem", "full": "9999px" }
```

Override `md` to `0` for `brutalist`/`luxury`, to `0.75rem` for `playful`, to `0.5rem` for `warm-organic`/`handcrafted`.

## Shadows

```
{
  "sm": "0 1px 2px rgba(0,0,0,.06)",
  "md": "0 4px 12px rgba(0,0,0,.08)",
  "lg": "0 10px 30px rgba(0,0,0,.12)"
}
```

- `brutalist` → flat: replace all with `0 0 0 transparent` and use solid borders (`border: 2px solid var(--text)`).
- `luxury` / `editorial` → keep `sm`/`md`, drop `lg` (replace with `0 8px 24px rgba(0,0,0,.06)`).
- `playful` → bump opacity: `md: 0 6px 16px rgba(0,0,0,.12)`, `lg: 0 16px 40px rgba(0,0,0,.18)`.
- `tech-futurist` → allow one glow: `glow: 0 0 24px var(--accent)`.

## Contrast — the short math

- WCAG AA body text: contrast ≥ 4.5 : 1.
- WCAG AA large text (≥ 18.66px bold, or ≥ 24px regular): contrast ≥ 3 : 1.
- WCAG AAA body text (target for `text` on `background`): contrast ≥ 7 : 1.
- CTA accent on background: ≥ 3 : 1 (large/icon-adjacent) or ≥ 4.5 : 1 (solid-fill button with small label).

Use the relative-luminance formula from [WCAG 2.2 §1.4.3]. The planner does not need to be creative here — when in doubt, darken `text` or lighten `background` until the ratio clears.

## Motion cheatsheet

| animationLevel | Max duration | Triggers | Parallax | Video bg | Audio-reactive |
| --- | --- | --- | --- | --- | --- |
| `none`      | 150ms | hover only | no  | no  | no  |
| `subtle`    | 300ms | hover, focus | no  | no  | no  |
| `moderate`  | 500ms | hover, focus, scroll-into-view | no  | no  | no  |
| `expressive`| 800ms | any | yes | yes | yes |

All levels: respect `prefers-reduced-motion: reduce` by shortening durations to 0–100ms and removing scroll-triggered motion.

## Open questions to surface

Whenever the planner has to derive instead of read, write an `openQuestions[]` entry with `context` naming the specific field, for example:

- `"brandColors.primary was missing; derived #1F2937 from designStyle. Confirm or replace."`
- `"typographyPreferences.heading was empty; suggested Fraunces per editorial designStyle."`

These are non-blocking (`blocking: false`) unless a WCAG AA floor could not be reached, in which case `blocking: true`.
