# Loan Against Securities Window for Broker Apps

A mobile-first prototype of a **loan-against-securities experience inside an investing app**: borrow instantly against your mutual funds, shares, ETFs and REITs without selling them, with an app that **guides first-time borrowers and warns them before the market forces a sale**.

Part of an Associate Product Manager case study by **Priyansh Gupta**.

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
6. **Margin call flow:** shortfall, 7-day countdown, exactly what would be sold
7. **REIT/InvIT payouts settle interest:** distributions offset monthly interest
8. **Crash replay:** real 2020 prices replayed to measure how many days of warning borrowers would get
9. **Analytics:** conversion funnel and safety guardrails

## Status

In development. Product spec and working rules for contributors (and Claude Code) are in [`CLAUDE.md`](CLAUDE.md).

## Run it locally

_Setup steps will be added once the app is scaffolded._
