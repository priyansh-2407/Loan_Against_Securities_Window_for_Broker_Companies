# Design system: LAS Window (master)

Source: `ui-ux-pro-max`, using the "Banking/Traditional Finance" palette, "Financial Trust" type pairing, and Minimalism/Swiss style (variance 3, motion 3, density 5). The first search result was a dark gold/purple "crypto" palette. It was rejected because the brief is light, calm and trustworthy, with no neon and no loud gradients.

## Colour (light mode only)
| Token | Hex | Use |
|---|---|---|
| `--bg` | `#F8FAFC` | App background |
| `--card` | `#FFFFFF` | Cards, sheets |
| `--ink` | `#0F172A` | Primary text |
| `--ink-muted` | `#475569` | Secondary text (AA on white and bg) |
| `--border` | `#E2E8F0` | Hairlines |
| `--surface-muted` | `#EEF2F6` | Chips, inputs, desktop backdrop |
| `--primary` | `#1E3A8A` | Primary CTA only (white text), focus ring |
| `--safe` / `--safe-tint` | `#15803D` / `#F0FDF4` | Cushion: safe |
| `--watch` / `--watch-tint` | `#B45309` / `#FFFBEB` | Cushion: watch |
| `--risk` / `--risk-tint` | `#B91C1C` / `#FEF2F2` | Cushion: at risk, margin call |
| `--info` | `#1D4ED8` | Links, info icons |

Risk colours always come with a text label ("Safe", "Watch", "At risk"). Colour is never the only signal.

## Type
- IBM Plex Sans + IBM Plex Sans Devanagari, self-hosted through `next/font`.
- Scale: 32 / 24 / 20 / 17 / 15 / 13 px. Body text is 16 with a line height of 1.5. The hero amount is 40 semibold.
- All amounts use `font-variant-numeric: tabular-nums`.
- Money is written in Indian format: ₹1,25,000 · ₹2.5L · ₹1.2Cr (`lib/engine/money.ts`).

## Shape, space, touch
- 4pt grid; page gutter 16–20px.
- Radius: cards 12px, sheets 20px, chips are pills.
- Each card has a 1px border plus one soft shadow (`0 1px 2px rgb(15 23 42 / .06)`).
- Tap targets are at least 44px. The primary CTA is 52px, pinned to the bottom with `env(safe-area-inset-bottom)`.

## Icons
Lucide, 20–24px, 1.75 stroke. Never use emoji as icons.

## Motion
- UI moves in 150–250ms on `cubic-bezier(0.23, 1, 0.32, 1)`. Vaul sheets take about 400ms.
- Animate only `transform` and `opacity`. The cushion bar uses `scaleX`.
- Nothing animates per keystroke except the cushion bar.
- All motion is interruptible. `prefers-reduced-motion` gets instant state changes.

## Layout
- Designed at 390px. On desktop the app sits in a centred phone column (max 430px) on `--surface-muted`.
- Bottom nav has three tabs: Portfolio, Loan, More. Replay, Analytics, Settings and the Demo panel live under More.
- Every screen has one primary action, and every number has an "i" that explains it.
- The footer reads "Prototype · simulated lender · not investment advice".

## Anti-patterns
No playful styling, no hidden fees, no purple or pink gradients, no neon. Never nudge users toward the full limit.
