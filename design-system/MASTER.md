# Design system: LAS Window (master)

Source: `ui-ux-pro-max`, using the "Banking/Traditional Finance" palette, "Financial Trust" type pairing, and Minimalism/Swiss style (variance 3, motion 3, density 5). The colours were later replaced by the two themes below, after the product owner found the first version too basic.

## Colour: two themes
Light is **warm and friendly** (cream, violet, lavender); dark is **premium** (near-black, gold). Chosen by the product owner. Values live in `app/globals.css`; components only use tokens, never raw colours.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#fbf6ef` | `#0e0f13` | App background |
| `--card` | `#ffffff` | `#191b21` | Cards, sheets |
| `--ink` | `#2c2033` | `#f2efe8` | Primary text |
| `--ink-muted` | `#655a70` | `#b5b0a5` | Secondary text |
| `--border` | `#ece1d5` | `#2f323b` | Hairlines |
| `--surface-muted` | `#f5ede3` | `#24262e` | Chips, inputs, desktop backdrop |
| `--primary` | `#4b3490` | `#e0c48f` | Main buttons, links, focus ring |
| `--on-primary` | `#ffffff` | `#241b08` | Text on primary |
| `--hero` | `#e7defa` | `#1f2129` | The one strong card per screen |
| `--hero-ink` | `#2b1d4f` | `#f2efe8` | Text on hero |
| `--safe` | `#17703a` | `#7ccf95` | Cushion: safe |
| `--watch` | `#96490a` | `#ff9f50` | Cushion: watch |
| `--risk` | `#b3261e` | `#ff8d80` | Cushion: at risk, margin call |

- `--h1` to `--h5` are one colour per holding, the same in the portfolio bar and the list.
- Green, amber and red only ever mean safe, watch and risky (plus gain or loss on a price). They always come with a text label.
- Text is at least 4.5:1 and graphics at least 3:1 against every background they sit on.

## Type
- IBM Plex Sans + IBM Plex Sans Devanagari, self-hosted through `next/font`.
- Scale: 32 / 24 / 20 / 17 / 15 / 13 px. Body text is 16 with a line height of 1.5. The hero amount is 40 semibold.
- All amounts use `font-variant-numeric: tabular-nums`.
- Money is written in Indian format: ₹1,25,000 · ₹2.5L · ₹1.2Cr (`lib/engine/money.ts`).

## Shape, space, touch
- 4pt grid; page gutter 16–20px.
- Radius: light cards 22px and controls 16px; dark cards 14px and controls 10px; sheets 28px; chips are pills.
- Each card has a 1px border plus one soft shadow (`0 1px 2px rgb(15 23 42 / .06)`).
- Tap targets are at least 44px. The primary CTA is 52px, pinned to the bottom with `env(safe-area-inset-bottom)`.

## Icons
Lucide, 20–24px, 1.75 stroke. Never use emoji as icons.

## Motion
- UI moves in 150–250ms on `cubic-bezier(0.23, 1, 0.32, 1)`. Vaul sheets take about 400ms.
- Animate only `transform` and `opacity`. The cushion bar uses `scaleX`.
- Illustrations (`components/las/Art.tsx`) use theme colours. Guide scenes play once, then hold still.
- The safety dial is a reading, not a control. Falls are tried in one place: the what-if sliders, one per holding.
- Nothing animates per keystroke except the cushion bar.
- All motion is interruptible. `prefers-reduced-motion` gets instant state changes.

## Layout
- Designed at 390px. On desktop the app sits in a centred phone column (max 430px) on `--surface-muted`.
- Bottom nav has three tabs: Portfolio, Loan, Settings. Language, theme, text size, loan alerts, help and demo controls live in Settings.
- Every screen has one primary action, and every number has an "i" that explains it.
- The footer reads "Prototype · simulated lender · not investment advice".

## Anti-patterns
No hidden fees, no gradients, no neon, no confetti, streaks or badges. Never nudge users toward the full limit.
