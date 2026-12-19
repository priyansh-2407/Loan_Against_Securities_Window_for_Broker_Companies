# CLAUDE.md — Loan Against Securities Window for Broker Apps

Read this whole file before doing anything in this repo. It is the single source of truth for what we are building and why. Full research detail lives in `docs/RESEARCH.md`; read it before designing any screen or writing any copy.

---

## 1. What this project is

A working, mobile-first prototype of a **Loan Against Securities (LAS) window inside a broker/investing app** (think Groww, Zerodha, Upstox). An investor borrows instantly against the mutual funds, shares, ETFs and REITs/InvITs they already hold, without selling them.

It is the centrepiece of an **Associate Product Manager case study** by Priyansh Gupta (IIT Ropar; former intern at 360 ONE Prime, NBFC & Debt Capital Markets, where he tracked LTV, eligible collateral, margin excess/shortfall and concentration risk from the lender's side). The prototype must show **product judgement**, not just screens: every feature traces back to research, and the app must feel like a real, operational fintech product on a phone.

**One-line pitch:** *Invest without worrying about emergencies: borrow instantly against your investments, with an app that guides you through it and warns you before the market forces a sale.*

**The core insight:** today's LAS apps are reactive. They show what you *can* borrow and alert you only *after* your loan breaches the limit (a margin call, then a ~7-day cure window, then forced sale). Our product is proactive: it guides first-time borrowers, shows how *safely* they are borrowing, and warns them *before* a shortfall.

This is a **prototype with a simulated lender**. No real money, no real lending, no real KYC, no investment advice. Say so visibly in the app (footer or settings) without making it look like a toy.

---

## 2. Research (summary — details in `docs/RESEARCH.md`)

**Method:** 15 in-person and phone interviews with investors in Jaipur (Vidhyadhar Nagar, VKI industrial area, Vaishali Nagar), 9–10 December 2026. 10-question structured survey plus open questions. Sample: mostly salaried (6), managers/staff (4), self-employed (3); portfolios mostly ₹50k–₹10L; main apps Groww (7), Zerodha (4).

| Finding (n = 15) | Result | What it means for the product |
|---|---|---|
| Kept cash idle instead of investing, in case they need it suddenly | **93%** | Positioning: "invest and keep access to your money" |
| Didn't know you can borrow against investments | **47%** | Discovery is a real problem: surface the option at the right moment (e.g. when someone tries to redeem) |
| Understood what happens to the loan if investments fall 20% | **27%** | Margin calls are poorly understood: plain-language explanation is essential |
| Would withdraw more than they need (₹2.5L or ₹3L when they need ₹2L of a ₹3L limit) | **47%** | Anchoring on the full limit is real: the safety cushion on the withdraw screen is a core feature |
| Fear of losing investments stops them borrowing | **53%** | Trust and control features matter more than speed |
| "Process seems complicated" / "Don't understand it" as barriers | **47% / 40%** | Guidance is the #1 job |
| Would prefer a loan against securities at up to 14% over asking friends or the market | **60% yes**, 20% maybe, 20% no | There is demand once people understand it |
| Most-wanted features (several allowed) | **Process guidance 80%**, safety meter 73%, early warning 60%, choose what's sold 20%, interest from payouts 7% | Build priority |

**Qualitative insights from interviews:**
- People believe it needs **heavy paperwork** and are **not confident using phones**. In reality, digital LAS is near-paperless (PAN, OTP, linked bank account). The gap is perception and guidance, not features.
- **Trust comes from transparency**: two respondents independently said the company being transparent and *not hiding any numbers* would make them trust a loan offer. Show every number: rate, fees, LTV, what happens when.
- Some had never thought of it or "had doubts so never dug into it".
- A business owner said the amount he needs is often bigger than his portfolio and he prefers loan against property: the limit must be shown honestly, and the product is for short-to-medium needs.
- One said it would let *small-portfolio users* borrow too and still keep investing.

**Modelled data:** a spreadsheet also holds 35 *modelled* (synthetic) responses for segments not covered by interviews (young first-jobbers, HNIs, traders, retirees). They are hypotheses, **never research results**. Never present modelled numbers as interview findings in the app, README or case study.

---

## 3. Problem statement

> LAS apps show borrowers what they *can* borrow, not how *safely* they are borrowing. First-time borrowers believe it needs paperwork, don't understand margin calls, anchor on the full limit, and learn about risk only after a margin call is triggered. **How might we help retail investors borrow against their investments confidently and safely, and act before a shortfall forces a sale?**

---

## 4. Users

- **Primary:** salaried and self-employed retail investors in Tier-1/Tier-2 India, portfolio ₹50k–₹10L, mostly equity mutual funds and some stocks, on Groww/Zerodha. Low-to-medium financial literacy about credit, **low phone confidence**, Hindi/English bilingual.
- **Secondary:** REIT/InvIT and dividend holders (larger portfolios) who would value interest settled from payouts.
- **Not the target:** active F&O traders looking for leverage. This product is liquidity for real needs, not leverage for trading.

---

## 5. Product principles (apply to every screen)

1. **Guide first.** Assume the user has never borrowed against investments and is unsure on a phone. One idea per screen, one primary action, large tap targets.
2. **Show every number.** Rate, fees, LTV, limit, what happens on a fall. No hidden terms. Transparency builds trust.
3. **Safety over volume.** We measure success as people borrowing *and staying safe*, not as maximum drawdown. Never nudge users to take more.
4. **Warn before, not after.** Every risk state has a pre-warning and a one-tap fix.
5. **Plain language, Hindi + English.** Two fixed terms: **your limit** (the most you can borrow) and **margin-call level** (where a margin call starts). Describe the trigger as a fall in the pledged investments, never as "loan goes above ₹X". Exception: the pledge review page states it as an LTV ("if your loan crosses 60.3% LTV"), with the LTV you'd start at. No jargon without an inline explanation ("LTV: how much you can borrow for every ₹100 you pledge").
6. **Feel native.** Smooth, fast, interruptible motion; bottom sheets; toasts; haptic-style feedback. It should feel like an installed app.

---

## 6. MVP scope (build all of these)

### F1. Onboarding and guidance ("How to get a loan in a few taps")
- First screen: **"No documents to upload: just your PAN, an OTP and your bank account."**
- A 4-step visual walkthrough of the real flow (check limit → pick holdings → confirm with OTP → money in bank), with a **slot for a tutorial video** (placeholder component that accepts a video URL later; show a poster frame and duration "1 min").
- After the walkthrough, one **check question**: "If your investments fall 20%, what might happen?" with the same 4 options as research Q8. Give friendly feedback on the answer and explain briefly. Log the answer (it lets us compare understanding before vs after).
- **Language** is asked once on first launch (English or हिंदी) and changed later in Settings. It is not in the top bar of every screen.
- **"Need help? Request a call"** button on every step of the borrow flow (simulated: shows a confirmation toast).
- Skippable for returning or experienced users, but shown by default the first time.
- Coach marks: on the first real pass through the pledge flow, highlight the next button ("Tap here next").

### F2. Portfolio and eligibility
- A seeded **demo portfolio**: a Nifty 50 index fund, a flexi-cap fund, a liquid fund, one large-cap stock (e.g. RELIANCE), one REIT (e.g. Embassy Office Parks REIT). Let the user edit quantities.
- Per holding: current value, LTV %, **eligible amount**, and whether it is eligible. Explain LTV in one line.
- Total eligible limit at the top.

### F3. Pledge flow with sell order
- Select holdings to pledge (selective pledging; default: suggest keeping some holdings unpledged as a reserve, and explain why: "If markets fall, you can pledge these to fix a shortfall without paying cash").
- **Sell order step:** "If a margin call isn't fixed within 7 days, sell in this order" — drag to reorder (also up/down buttons for accessibility). Pre-fill a sensible default (least volatile first: liquid fund → index fund → others) and show hints like "exit load applies" or "tax on gains ~₹X". One line: "The lender sells only what's needed to cover the shortfall, and has the final say if your order isn't enough." Editable later from the dashboard.
- **Mock OTP** confirmation (demo OTP shown on screen, e.g. 123456). Success screen with the sanctioned limit.

### F4. Withdraw with safety cushion
- Amount input with a **live safety cushion bar** as the user types: green (≥ 40% cushion, or higher if the pledged mix fell further in the 2020 replay), amber (15–40%), red (< 15%), with plain copy: "Your pledged investments can fall 18% before you'd need to act." Also says whether the loan would have survived the 2020 crash, worked out from the pledged holdings (`crashFall`); nothing is claimed for holdings without 2020 prices.
- Quick-pick chips (e.g. ₹50k, ₹1L, ₹2L) that never default to the full limit.
- **Soft confirm** before a withdrawal that leaves a red cushion, or one that wouldn't have survived the 2020 crash: "Take ₹X instead" or continue. A pause, never a block.
- **Redeem vs borrow comparison** for the same amount and an expected duration: exit load + tax on redeeming + lost growth, versus total interest on borrowing. A clear, conditional verdict ("Borrowing costs less if you repay within ~14 months"). Never present it as advice.
- Show rate, processing fee and interest-only-on-what-you-use before confirming. Money "credited" to a masked bank account.

### F5. Loan health dashboard
- **Health gauge** showing the cushion %, with the same colours as F4.
- **"What if markets fall X%?" sliders** (0–60%): a drop-down card with one slider for all holdings, and fold-out groups (mutual funds, shares, ETFs, REITs/InvITs) holding **one slider per pledged holding**, so different falls can be set together and add up (single stocks can fall more than funds). Shows new cushion, LTV and shortfall in ₹ if any. The health gauge is a reading only, not draggable.
- **Tiered alerts:** red when cushion < 15% (the same line as the red band); borrowers can ask for an earlier amber warning at 20% or 25% in Settings. Each with one-tap fixes: pledge more, repay part, or see what would be sold.
- Drawn amount, available limit, interest accrued, next interest debit date, transaction history.

### F6. Margin call flow
- Triggered when the drawn amount exceeds the eligible limit (simulate it with a "Simulate market fall" control in a demo panel).
- Shows the **shortfall in ₹**, a **7-day countdown**, and three fixes (pledge more, repay, do nothing) with the exact consequence of each.
- Shows **exactly what will be sold, in the user's sell order**, if not fixed by the deadline.

### F7. REIT/InvIT payouts settle interest
- Option: Off / Cover interest / Cover interest and reduce loan.
- Quarterly distributions are swept into an **interest credit balance**; each monthly interest debit draws from the credit first, then from the bank. Show "₹1,800 credit covers your next 1.5 months of interest".
- On loan closure, leftover credit is refunded. With "reduce loan", unused credit older than 3 months goes to principal.
- Copy must never promise the loan "pays itself": payouts *can help cover* interest.

### F8. Crash replay (case study evidence page)
- Lives at `/replay`, linked from the README. **Not in the app's menus:** 53% fear losing their investments, so a crash chart isn't a borrower feature.
- Replay **real historical prices** for the demo portfolio over a real crash window (default: 1 Jan – 30 Apr 2020), day by day.
- Chart: LTV over time against the margin-call line, with markers for **when our early warning (cushion < 15%) would fire** vs **when the margin call fires**.
- Output: **"days of advance warning"**, and a comparison at different starting draw levels (e.g. 50%, 70%, 100% of limit). These numbers go into the case study.

### F9. Analytics (demo)
- Log events locally: `offer_seen`, `borrow_tapped`, `tutorial_started`, `tutorial_completed`, `tutorial_skipped`, `check_answered` (with correctness), `pledge_started`, `otp_confirmed`, `withdraw_started`, `risk_confirm`, `withdraw_completed` (with % of limit), `loan_state` (current % of limit, cushion, margin call open or not), `alert_shown`, `fix_action`, `margin_call`, `sell_order_set`, `sell_order_changed`, `help_requested`.
- An **Analytics screen** showing the funnel (offer seen → tapped borrow → completed tutorial → pledged → withdrew), tutorial completers vs skippers conversion, and **guardrails**: average % of limit in use now (each borrower's current drawn ÷ limit), users with cushion < 15%, margin calls, forced sales.
- Lives at `/analytics`, opened from Settings → Demo. Shows this browser's own events, or clearly labelled made-up sample data in which guide completers and skippers behave the same.
- A "Reset demo" control.

---

## 7. Calculation rules (implement as pure, tested functions)

Put all of these in one domain module (e.g. `lib/engine/`), with unit tests and hand-checked examples in the tests. UI must never re-implement them.

- **Holding value** = units × latest price (NAV for MFs).
- **Two LTVs per asset class** (see the table below): the **lending LTV** (how much we lend) and a higher **margin-call LTV** (when a margin call fires). The gap is the lender's buffer, so a normal dip doesn't trigger a call the day after you borrow.
- **Eligible amount per holding** = value × lending LTV for its asset class, only for pledged holdings.
- **Eligible limit** (what you can withdraw) = Σ eligible amounts of pledged holdings (capped at ₹1 crore per individual).
- **Margin-call limit** = Σ value × margin-call LTV of pledged holdings (not capped: it measures collateral, not lending).
- **Cushion (buffer)** = 1 − drawn ÷ margin-call limit. With a uniform fall, the market can fall by the cushion before a margin call. Drawing the full eligible limit on equity funds (50% → 60%) leaves a 16.7% cushion.
- **Pledges are counted in units**, not whole holdings: only pledged units back the loan (`collateral()`). Units bought later stay free until pledged through "Pledge more", and a forced sale never touches them.
- **Margin call** starts when drawn > margin-call limit, and **ends only when drawn ≤ the lending limit** (today's value × lending LTV, the "drawing power" lenders use). **Shortfall** = drawn − lending limit (the minimum to cure). Curing only to the trigger would leave the loan one small fall from another call. The app also shows the amount that restores a safe (green) cushion, as the recommended fix.
- **Market moves by type:** a share-market move applies in full to equity funds, ETFs and shares, about 65% to REITs/InvITs (Embassy vs Nifty in 2020), and 0% to liquid and debt funds (`MARKET_SHARE`). Used by the demo buttons and the main what-if slider.
- **Stress test:** apply a % fall to all holdings or to one holding; recompute eligible limit, margin-call limit, cushion and shortfall.
- **One set of bands everywhere** (withdraw, dashboard, alerts, analytics): green ≥ 40% or the mix's own 2020 fall if higher, amber 15–40%, red < 15%. Alerts fire from red; always alerting through amber would warn people from day one. Margin call when cushion < 0.
- **Cure window:** 7 days from the margin call. After it, sell pledged holdings **in the user's sell order**, only as many units as needed to clear the shortfall. Selling x units at price p repays x·p and removes x·p·(lending LTV) of lending limit, so x = shortfall ÷ (p × (1 − lending LTV)). Include it in tests.
- **Interest:** simple daily accrual on the drawn amount = drawn × annual rate ÷ 365; debited monthly. Interest only on what is drawn, not on the limit.
- **Distribution credit:** payouts add to credit; each monthly debit uses credit first, then bank; leftover refunded on closure.
- **Redeem vs borrow:** redeem cost = exit load (if within lock period) + capital-gains tax estimate + expected growth forgone over the period; borrow cost = interest over the period + processing fee.

**Configurable defaults** (keep in one config file; label demo assumptions in the UI's "How this works" sheet):

| Setting | Demo default | Note |
|---|---|---|
| LTV, equity mutual funds and equity ETFs | Lend 50% · margin call 60% | RBI cap 75% (banks) |
| LTV, debt / liquid mutual funds | Lend 80% · margin call 85% | RBI cap 85% (banks) |
| LTV, listed shares (Group-1 only) | Lend 50% · margin call **62.5%** | RBI cap 60% (banks), 50% (NBFCs). **The 62.5% trigger is a deliberate demo assumption above RBI's cap; label it in the UI.** |
| LTV, REITs / InvITs | Lend 50% · margin call 60% | RBI cap 75% (banks) |
| Interest rate | 10.5% p.a. | Demo assumption |
| Loan term | 12 months from approval, interest only; the amount borrowed is due at the end unless renewed (the demo lender renews automatically, no fee) | Demo assumption; 12 months is common |
| Processing fee | ₹999 one-time | Demo assumption |
| Safety bands | green ≥ 40%, amber 15–40%, red < 15% (alerts start here) | Calibrated on our 2020 replay; one crash, not a guarantee |
| Cure window | 7 days | Common lender practice; check KFS in real life |
| Equity MF exit load | 1% within 1 year | Typical; per fund |
| Capital gains tax | Make rates configurable; show "estimate" | Do not hard-code as advice |

RBI caps are from lender and fintech summaries of the amended Commercial Banks (Credit Facilities) Directions, effective 1 July 2026 (the RBI PDF could not be fetched automatically); verify against rbi.org.in before quoting them. The simulated lender is modelled as a bank. RBI also values collateral at sanction at the lower of the 6-month average and the previous close; the prototype uses the latest price (simplification).

**Eligibility rules:** eligible: equity and debt mutual funds, listed Group-1 shares, equity/debt ETFs, REIT and InvIT units, government securities, sovereign gold bonds. **Not eligible:** options and futures, gold/silver/commodity ETFs, illiquid small stocks. Never offer loans to fund F&O margin.

---

## 8. UX, design and copy

- **Skills:** use `ui-ux-pro-max` to generate the design system first (fintech, trust, mobile, two themes: warm and friendly light, premium dark, see `design-system/MASTER.md`; avoid neon and loud gradients). Use Emil Kowalski's skills for polish: `emil-design-eng`, `apple-design`, `gestures` (bottom sheets, drag-to-reorder), `mobile-native` (safe areas, tap highlight, 100vh, input zoom), `break-ui` (test long names, Hindi text, large ₹ amounts), `review-animations`. If `taste-copywriting` is available, use it for all copy.
- **Mobile-first:** design at 390px width first; on desktop, show the app centred in a phone-width column.
- **Money formatting:** Indian numbering (₹1,25,000; ₹2.5L; ₹1.2Cr). Tabular numbers for amounts.
- **Accessibility:** WCAG AA contrast, 44px minimum tap targets, visible focus, reduced-motion support, no colour-only meaning (cushion colours always come with text).
- **Copy:** short, plain, reassuring, never pushy. Every risk message says what happened, what it means in ₹, and the fix. Hindi translations for all user-facing strings via a simple i18n dictionary (no machine-translation API calls at runtime).
- **Motion:** purposeful and fast (150–250ms for UI, sheets up to ~400ms), ease-out, interruptible, nothing animates on high-frequency actions. Respect `prefers-reduced-motion`.

---

## 9. Tech stack and architecture

- **Next.js (App Router) + TypeScript (strict)**, **Tailwind**, **shadcn/ui**, **Motion**, **Vaul** (bottom sheets), **Sonner** (toasts), **Recharts** (charts), **dnd-kit** (sell-order reordering), **Vitest** (unit tests), **Playwright** (a few end-to-end flow tests).
- **PWA:** installable, app icon, splash, offline shell.
- **State:** client state persisted in `localStorage` (Zustand or React context). No backend database needed.
- **Data:** Next.js route handlers fetch real prices and cache them as JSON in the repo (`data/cache/`) so demos work offline:
  - Mutual fund NAV history: `https://api.mfapi.in/mf/<scheme_code>` (look up correct scheme codes for the chosen funds and record them in config).
  - Stocks and REITs: Yahoo Finance daily history (e.g. `RELIANCE.NS`, `EMBASSY.NS`).
  - Include a script to refresh the cache and commit the cached crash-window data.
- **Structure suggestion:** `app/` (routes), `components/` (UI), `lib/engine/` (pure calculations + tests), `lib/data/` (price fetching + cache), `lib/i18n/`, `lib/analytics/`, `config/` (defaults), `docs/`.
- **Deploy:** GitHub Pages, as a static export (`output: "export"`), published by `.github/workflows/pages.yml` on every push to main. No server features (route handlers, server actions) can be used. Keep the README's setup steps working from a fresh clone.

---

## 10. Metrics (show in Analytics, explain in README)

- **Conversion funnel:** offer seen → tapped borrow → tutorial completed/skipped → pledged → withdrew. Key ratio: **tapped borrow → withdrew**.
- **Guidance impact:** conversion and check-question correctness for tutorial completers vs skippers.
- **North star:** share of borrowers who borrow and stay safe (no forced sale within 90 days). Only borrowers past 90 days can count as safe (before that: "too early"); a forced sale counts at once; an open margin call is never safe.
- **Guardrails:** average % of limit in use now, share of borrowers with cushion < 15%, margin calls per 100 loans, forced-sale rate, help requests.

---

## 11. Guardrails and compliance

- Clearly a **prototype with a simulated lender**. No real KYC, no real PAN validation, no real OTP, no real bank transfers.
- **No investment advice:** show facts and the user's own numbers, never "you should sell X" or "buy Y". The redeem-vs-borrow verdict is conditional and labelled as an estimate.
- The lender makes the credit decision; the app shows that the lender has the final say on sales.
- Don't collect or store real personal data. Use obviously fake demo names and masked accounts.
- Respect that research numbers come from 15 real interviews; don't inflate them anywhere.

---

## 12. Out of scope

Real lending or payments, real KYC/CKYC, real CAMS/KFintech lien marking, user accounts and auth, backend databases, F&O or trading features, loans for trading margin, push notifications to real devices (simulate in-app).

---

## 13. How to work in this repo

1. **Plan first.** For any new feature, propose the approach (files, data model, edge cases) and wait for approval before writing code.
2. **Engine before UI.** Build and test `lib/engine/` first; show tests passing with hand-checked examples before any screen uses it.
3. **One flow at a time,** in the order F1 → F9 (F2–F4 can come before F1 if it helps to test the engine). Run the app after each flow and check it in the browser at phone width.
4. **Comment the key logic** in plain English so the product owner can explain it in interviews.
5. **Keep README current:** setup, screenshots, product rationale, metrics, and the research summary.
6. **Small commits** with clear messages. Never commit secrets.
7. When unsure about a product decision, check this file and `docs/RESEARCH.md` first, then ask.

## 14. Definition of done (per flow)

- Matches the spec above and the research reasoning.
- Works at 390px and on desktop (centred phone column), in English and Hindi.
- Passes `break-ui` worst-case data (long names, Hindi text, ₹ crores, zero holdings).
- Motion reviewed against Emil's principles; reduced motion respected.
- Engine logic covered by unit tests; the flow has at least one end-to-end test.
- Analytics events fire for the flow.
