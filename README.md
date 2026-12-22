# Loan Against Securities Window for Broker Apps

**Stay invested, even when you need money.** Borrow against your investments instead of selling them, so they keep working for you.

A mobile-first prototype of a **loan-against-securities experience inside an investing app**: borrow instantly against your mutual funds, shares, ETFs and REITs without selling them, with an app that **guides first-time borrowers and warns them before the market forces a sale**.

Part of an Associate Product Manager case study by **Priyansh Gupta**.

### [▶ Open the app](https://priyansh-2407.github.io/Loan_Against_Securities_Window_for_Broker_Companies/) · [📉 Open the 2020 crash replay](https://priyansh-2407.github.io/Loan_Against_Securities_Window_for_Broker_Companies/replay/) · [📊 View the case study deck (PDF)](docs/case-study-deck.pdf)

Best on a phone. On a computer it shows in a phone-width column.

> **Prototype only.** The lender is simulated: no real lending, KYC, OTP or payments, and nothing here is investment advice.

## The problem

Loan-against-securities apps show borrowers what they *can* borrow, not how *safely* they are borrowing. In 15 interviews with investors in Jaipur (December 2026):

- **93%** keep cash idle in case they need money suddenly
- **47%** didn't know they could borrow against their investments
- only **27%** understood what happens to the loan if investments fall 20%
- **47%** would withdraw more than they need when shown a bigger limit
- **80%** asked for process guidance, **73%** for a safety meter, **60%** for an early warning

Full research: [`docs/RESEARCH.md`](docs/RESEARCH.md).

## What the prototype does

1. **Guided onboarding:** "No documents: just PAN, OTP and bank account", a step-by-step walkthrough, tutorial video, Hindi/English, help call
2. **Eligibility:** limit per holding with clear LTV explanations
3. **Pledge with sell order:** choose in advance which holdings get sold first if a margin call isn't fixed
4. **Withdraw with a safety cushion:** a live indicator of how far markets can fall before you'd need to act
5. **Loan health dashboard:** stress-test slider, tiered early warnings, one-tap fixes
6. **Margin call flow:** shortfall, 7-day countdown, exactly what would be sold. The call ends when the loan is back within the lending limit, the way lenders measure a shortfall ([Bajaj Finance](https://www.bajajfinserv.in/service-guides/know-your-loan-against-securities), [Mirae Asset](https://www.miraeassetfin.com/blogs/loan-against-mutual-funds-and-shares/what-is-a-margin-call-in-loan-against-securities.html))
7. **REIT/InvIT payouts settle interest:** distributions offset monthly interest
8. **Crash replay** (`/replay`, a case study page outside the app's menus): real 2020 prices replayed to measure how many days of warning borrowers would get
9. **Analytics:** conversion funnel and safety guardrails

## Evidence: the 2020 crash replay

The demo portfolio run through real daily prices, 1 January to 30 April 2020, with nobody repaying. [Play it here](https://priyansh-2407.github.io/Loan_Against_Securities_Window_for_Broker_Companies/replay/).

| Borrowed (share of limit) | Early warning | Margin call | Notice |
|---|---|---|---|
| 50% | None | None | – |
| 70% | 23 Mar 2020 | None | – |
| 90% | 12 Mar 2020 | 18 Mar 2020 | **6 days** |
| 100% | 27 Feb 2020 (first on 3 Feb, then off again) | 16 Mar 2020 | **18 days** |

- **How much you borrow matters most.** At 70% of the limit or less, there was no margin call.
- **The warning gave time to act, but not much.** At 90%, repaying ₹68,193 on warning day (back to a safe 40% cushion) would have avoided the margin call.
- **It set our safety colours.** This mix needed a 33% cushion to survive, the index fund alone 38%, Reliance alone 41%. So green starts at 40% (higher if your mix fell further), amber is 15–40% and red is below 15%. Our earlier "safe" line of 25% did not survive this crash.
- **At the full limit, the first warning called for a ₹68,676 repayment,** which is why the cushion, and whether the loan would have survived 2020, appear before the money is withdrawn.

Limits: one crash, one sample portfolio, end-of-day prices. The findings are pinned by tests in `lib/data/crash.test.ts`. Refresh the prices with `npm run prices` (mfapi.in and Yahoo Finance).

## How success is measured

In the app: **Settings → Product analytics**. It's built from taps in your own browser; nothing is sent anywhere.

- **Main goal:** borrowers with no forced sale within 90 days. Not bigger loans. Only people past 90 days can count as safe, a forced sale counts straight away, and an open margin call is never safe.
- **Funnel:** saw the offer → tapped borrow → finished or skipped the guide → pledged → withdrew. Key ratio: tapped borrow → withdrew.
- **Does the guide help?** Completers vs skippers, on withdrawing and on the "what if investments fall 20%?" question. People choose to skip, so only an A/B test could prove cause.
- **Safety checks:** share of limit used now, cushion below 15%, action taken after a warning, margin calls per 100 borrowers, forced sales, help requests.

The "Sample data" view is made up to show the screen with more people. It is not research or a result.


## Run it locally

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:3000. Run the calculation tests with `npm test`.
