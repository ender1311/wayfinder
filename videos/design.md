# Wayfinder — Tutorial Video Design System

Camera-ready brand tokens for Wayfinder tutorial videos. Wayfinder mirrors the Bible.com
(YouVersion) brand. These videos teach non-technical users how to use each Wayfinder feature.

## Palette

| Token           | Hex       | Use                                                   |
| --------------- | --------- | ----------------------------------------------------- |
| Ink (bg)        | `#121212` | Primary dark background                               |
| Off-white (fg)  | `#fcfafa` | Primary text on dark                                  |
| Brand Red       | `#ff3d4d` | Primary accent — step numbers, highlights, CTA, focus |
| Red Deep        | `#f03b3b` | Accent shade / pressed state                          |
| Red Soft        | `#ff6976` | Secondary accent, softer emphasis                     |
| Peach           | `#f8cb94` | Warm secondary accent (success / payoff highlights)   |
| Green           | `#57a16c` | "Done" / positive confirmation signal                 |
| Muted           | `#9a9494` | Secondary/label text on dark (passes AA at 20px+)     |
| Card            | `#1c1a1a` | Raised surfaces / panels / mock-UI fields             |
| Hairline        | `#302726` | Borders, dividers, field outlines                     |
| Field focus     | `#ff3d4d` | Active field outline in mock UI                       |

Lead with **Brand Red**. Use **Green** only for the final "done / you've got a link" beat.
Use **Peach** sparingly for the payoff (the generated link + QR).

## Typography

- **Display + body:** `Inter` (weights 600–800 headlines, 400–500 body). Built-in; embeds
  automatically. **Fallback note:** the app uses Typekit `aktiv-grotesk` / `ivypresto-headline`,
  which are not available locally for rendering. Inter is the chosen built-in stand-in — a clean
  neutral grotesque that holds the editorial feel. Do not invent other fonts.
- **Mono / data / UI labels:** `JetBrains Mono` for URLs, field values, code/Liquid snippets.
- Title-card headline 96–130px. Step titles 56–72px. Body 28–40px. Captions 40–46px
  (landscape) / 44–52px (portrait). Mock-UI labels 22–28px.
- `font-variant-numeric: tabular-nums` on numbers. Tight tracking on display: `-0.03em`.

## Layout system (tutorial template)

Every tutorial uses the same digestible structure so the section feels cohesive:

1. **Title card** — feature name + one plain-language line of what it's for.
2. **Step scenes (one idea each)** — a red step-number badge, a short step title, a one-line
   description, and a small mock-UI element using the **real on-screen label** (exact button /
   field text from the app). One step per scene keeps it easy to follow.
3. **Payoff scene** — the output the user gets (a link pill + QR glyph, or a Braze snippet),
   with a green "done" cue.

A subtle step-progress row (dots) may sit near the top to show position in the walkthrough.

## Corners & depth

- Border radius: 16–24px on cards/fields, 999px on pills/badges/chips.
- Depth: localized glows and soft shadows; avoid full-screen linear gradients on the ink bg
  (H.264 banding) — use radial glows or solid + localized red glow.

## Motion

- Calm, confident, friendly pacing for non-technical viewers — never frantic.
- `power3.out` / `expo.out` for entrances; vary at least 3 eases per scene.
- Red accents may use a slight overshoot `back.out(1.4)`.
- Scene transitions: crossfades and clean wipes. No jump cuts. Entrance-only per scene
  (the crossfade IS the exit); only the final scene may fade out.

## Voice / tone (narration)

- Warm, plain-spoken, encouraging — like a friendly colleague showing you around.
- Second person ("you"), present tense, short sentences. No jargon; if a term is unavoidable
  (deep link, UTM), say it in plain words first.
- Name the exact on-screen control the viewer should look for ("tap **Create Branch Link**").

## What NOT to do

- No blue (`#3b82f6`), no generic grays like `#333`, no `Roboto`/`Arial`.
- No web-UI opacity values for accents — use color at full, video-appropriate scale.
- No emojis in narration. Sparse, purposeful glyphs (✓, QR) in visuals only.
- No more than one new idea per step scene. No walls of text.
