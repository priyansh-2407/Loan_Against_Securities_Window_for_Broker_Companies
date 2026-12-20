# Loan Against Securities: proactive borrower experience

Priyansh Gupta · December 2026

## Summary

**Stay invested, even when you need money.** Borrow against your investments instead of selling them, so they keep working for you.

Loan-against-securities apps tell borrowers how much they *can* borrow, not how *safely*. I built a working prototype that guides first-time borrowers and warns them before a market fall forces a sale.

- **Problem:** in 15 interviews in Jaipur, only 27% understood what happens to their loan if investments fall 20%, and 47% would withdraw more than they need.
- **Product:** a loan window for a broker app (think Groww or Zerodha) covering mutual funds, Group-1 shares, ETFs and REITs/InvITs. It leads with a safety cushion, early warnings, a sell order chosen at pledge time, and guided onboarding.
- **Evidence:** replaying real prices from the 2020 crash, borrowers who drew 70% of their limit or less never got a margin call. At 90%, the early warning came 6 days before the margin call.
- **Decision it changed:** the crash showed my first “safe” line (25% cushion) would not have survived, so green now starts at 40%.

[Open the app](https://priyansh-2407.github.io/Loan_Against_Securities_Window_for_Broker_Companies/) (best on a phone) · [2020 crash replay](https://priyansh-2407.github.io/Loan_Against_Securities_Window_for_Broker_Companies/replay/) · [Code on GitHub](https://github.com/priyansh-2407/Loan_Against_Securities_Window_for_Broker_Companies)

Prototype only: the lender is simulated, with no real lending, KYC or payments, and nothing here is investment advice.

## Problem and context

Today’s apps react to risk instead of preventing it: they show a limit, then raise an alert only once the loan has already breached it.

**How a loan against securities works.** An investor pledges holdings they keep, and a lender sets a limit at a share of their value. That share is the loan-to-value ratio (LTV): how much you can borrow for every ₹100 pledged. Interest is charged only on what is drawn, not on the whole limit.

**What goes wrong.** When markets fall, the pledged value drops, but the loan stays the same. Once the loan goes above the margin-call level, the borrower usually gets about 7 days to repay or pledge more. After that, the lender sells holdings to cover the shortfall.

**Where current apps stop.** Broker apps already offer instant, near-paperless loans against mutual funds and shares, and most let borrowers choose what gets sold. What they show is the limit. What they leave out:

- how close the borrower is to a margin call before they withdraw
- a warning before the margin call, not after it
- guidance for people who believe the process needs paperwork

**Problem statement.** How might we help retail investors borrow against their investments confidently and safely, and act before a shortfall forces a sale?

**Who it is for:** salaried and self-employed investors in Tier-1 and Tier-2 India with ₹50,000–₹10 lakh portfolios, mostly in equity mutual funds, many unsure on a phone. It is not for futures and options traders looking for leverage: the product never lends against futures and options, or to fund trading margin.

## Research

The gap is understanding and trust, not features: people keep cash idle because they don’t know, or don’t trust, that they can borrow against what they hold.

**Method.** I ran 15 in-person and phone interviews with investors in Jaipur (Vidhyadhar Nagar, VKI industrial area, Vaishali Nagar) on 9–10 December 2026. Each used a 10-question structured survey plus open questions. Respondents were mostly salaried (6), managers or staff (4) and self-employed (3), with portfolios mostly between ₹50,000 and ₹10 lakh. Most used Groww (7) or Zerodha (4).

| Finding | Share (n = 15) |
| --- | --- |
| Kept cash idle instead of investing, in case they need it suddenly | 93% |
| Asked for process guidance (most-wanted feature) | 80% |
| Asked for a safety meter | 73% |
| Would take a loan against securities at up to 14% over asking friends or the market | 60% yes, 20% maybe |
| Asked for an early warning | 60% |
| Said fear of losing their investments stops them borrowing | 53% |
| Didn’t know you can borrow against investments | 47% |
| Would withdraw more than they need (₹2.5–3 lakh when they need ₹2 lakh of a ₹3 lakh limit) | 47% |
| Named “process seems complicated” as a barrier | 47% |
| Named “don’t understand it” as a barrier | 40% |
| Understood what happens to the loan if investments fall 20% | 27% |
| Asked to choose what gets sold | 20% |
| Asked for interest paid from payouts | 7% |

**What people said in the open questions:**

- Many believe it needs heavy paperwork and say they are not confident on a phone. Digital loans need only a PAN, an OTP and a linked bank account, so the gap is perception and guidance.
- Two respondents independently said they would trust an offer if the company didn’t hide any numbers.
- A business owner said the amounts he needs are often bigger than his portfolio, so he prefers a loan against property. The limit has to be shown honestly: this product is for short-to-medium needs.
- One respondent said it would let people with small portfolios borrow and still keep investing.

**Limits.** Fifteen interviews in one city is a directional sample, not a statistically representative one. Few respondents held REITs or InvITs, which explains the low interest in payouts. I also wrote 35 modelled responses for segments I couldn’t interview (first-jobbers, wealthy investors, traders, retirees). They are hypotheses only and none of the numbers above use them.

## From insight to product decision

Every feature traces back to a research finding. Process guidance was the most-wanted feature (80%), so it shaped every screen, not just onboarding.

| Finding | Decision | Where it shows |
| --- | --- | --- |
| 80% wanted guidance; 47% think it’s complicated | One idea and one main button per screen, a 4-step walkthrough, a slot for a tutorial video, a “Request a call” button on every step | Onboarding, pledge flow |
| People believe it needs paperwork | The first screen says: no documents to upload, just your PAN, an OTP and your bank account | Onboarding |
| 47% didn’t know the option exists | Compare the cost of redeeming with the cost of borrowing the same amount; in a real app, show this when someone taps redeem | Withdraw |
| 47% would withdraw more than they need | A live safety cushion as they type; quick picks that never default to the full limit; a pause before a thin cushion | Withdraw |
| Only 27% understood a 20% fall | A “what if markets fall?” slider and a check question after the walkthrough | Onboarding, dashboard |
| 60% wanted an early warning | Amber and red warnings before a margin call, each with a one-tap fix | Dashboard |
| 53% fear losing their investments | Choose what gets sold, set while pledging; keep some holdings unpledged as a reserve | Pledge flow |
| Trust comes from not hiding numbers | Show rate, fee, LTV, limit and what happens on a fall before every confirm | Every money screen |
| Hindi/English, low phone confidence | Hindi/English switch from the first screen; 44 px tap targets | Everywhere |
| REIT/InvIT holders get regular payouts | Payouts can go to an interest credit balance (low demand in this sample, kept as an option) | Payouts setting |

## What I built

The prototype is an installable mobile web app with nine features, a simulated lender, and real historical prices. It follows a borrower from first discovery to a margin call.

1. **Guided onboarding.** “No documents to upload” first, a 4-step walkthrough, a tutorial video slot, and a check question (“If your investments fall 20%, what might happen?”) logged to compare understanding before and after.
2. **Portfolio and eligibility.** A demo portfolio: a Nifty 50 index fund, a flexi-cap fund, a liquid fund, Reliance shares and an Embassy REIT. Each holding shows its value, LTV and eligible amount; futures margin is shown but never lent against.
3. **Pledge with a sell order.** Pick which holdings to pledge, keeping some as a reserve. Then drag to set the order in which they would be sold, with selling costs and tax shown in plain words. Confirmed with a demo OTP.
4. **Withdraw with a safety cushion.** A live bar shows how far markets could fall before the borrower must act. If an amount would leave a thin cushion, a sheet suggests the safe amount first.
5. **Loan health dashboard.** A cushion gauge, a “what if markets fall?” slider for the whole portfolio or one holding, and tiered warnings with one-tap fixes.
6. **Margin call flow.** The shortfall in ₹, a 7-day countdown, the exact result of each fix, and exactly what would be sold, in the borrower’s order.
7. **Payouts cover interest.** REIT/InvIT payouts go into a credit that pays monthly interest before the bank account does. The copy says payouts *can help cover* interest, never that the loan “pays itself”.
8. **2020 crash replay.** Real daily prices from 1 January to 30 April 2020, played day by day, showing when the warning and the margin call would have fired.
9. **Analytics.** The conversion funnel, guide completers vs skippers, and safety checks, built from taps in the browser.

**Built with:** Next.js, TypeScript, Tailwind, Zustand and Recharts, with Vitest tests on the calculation engine. Prices come from mfapi.in and Yahoo Finance and are cached so the demo works offline. All copy is in English and Hindi. I used Claude Code to build the product and write the code, working from a spec I wrote. The research and product decisions were mine.

## Key decisions and trade-offs

The biggest choice was to measure success by borrowers who stay safe, not by loan size. That costs some drawdown volume in exchange for fewer forced sales and more trust.

**Safety over volume.** Quick-pick amounts never default to the full limit, and the pledge success screen leads with the amount that keeps you in the safe zone, not the full limit. A borrower can still take everything after one pause. The trade-off is smaller average loans, which a lender earning interest on drawn amounts may push back on. My argument: a forced sale costs the customer, and probably the broker relationship too.

**Two LTVs, one cushion.** The lending LTV sets the limit (50% for equity funds and shares, 80% for liquid funds). A higher margin-call LTV (60% for equity funds) gives a buffer before a call. The cushion shows how far the pledged value can fall before the margin call level. A call ends only when the loan is back within the lending limit, which is how lenders measure a shortfall. The share margin-call level (62.5%) is a demo assumption above RBI’s 60% cap for banks, and the app labels it as one.

**Assets move differently.** In a demo market fall, the liquid fund doesn’t move and the REIT moves about 65% as much as equities. That figure comes from the 2020 data: Embassy REIT fell about 25% while the Nifty fund fell about 38%. Moving everything together would have overstated the risk of a mixed portfolio.

**Choose what gets sold, at pledge time.** Most apps ask after a margin call, under stress. Asking at the calm moment of pledging, with selling costs and tax shown, removes a decision from the worst moment. The lender still has the final say if the order isn’t enough, and the app says so.

**Payouts go to a credit, not straight to the loan.** REIT/InvIT payouts build a credit that pays interest first, refunded on closure. Paying principal directly is simpler but leaves interest debits to the bank account. The credit keeps the monthly experience predictable.

**Facts, not advice.** The redeem vs borrow comparison is labelled an estimate and gives a conditional result (“borrowing costs less if you repay within about 14 months”). It never says “you should”.

**Changes after an outside review of the live app:**

- The “safe” threshold moved from 25% to 40% cushion, after the crash replay showed 25% would not have survived 2020.
- Futures margin came out of the portfolio total, since it can’t be borrowed against.
- Margin-call copy now states the fall that triggers it (“after a fall of about 17% in what you pledge, if you borrow it all”).
- Analytics stopped counting an open margin call as safe; only borrowers past 90 days count.
- A risky withdrawal now gets one pause, with “Take ₹1,66,639 instead” as the main button.
- Selling costs and ₹0 tax are explained in plain words; limits round down and shortfalls round up.

## Evidence: the 2020 crash replay

How much people borrow matters more than any alert: at 70% of the limit or less, the demo portfolio never hit a margin call in the 2020 crash.

I ran the demo portfolio through real daily prices from 1 January to 30 April 2020, assuming nobody repaid. The early warning fires when the cushion drops below 15%.

| Borrowed (share of limit) | Early warning | Margin call | Notice |
| --- | --- | --- | --- |
| 50% | None | None | – |
| 70% | 23 Mar 2020 | None | – |
| 90% | 12 Mar 2020 | 18 Mar 2020 | 6 days |
| 100% | 27 Feb 2020 (first on 3 Feb, then off again) | 16 Mar 2020 | 18 days |

**What it showed:**

- **The warning buys time, but not much.** At 90% of the limit, repaying ₹68,193 on warning day (back to a 40% cushion) would have avoided the margin call. At the full limit, the first warning called for ₹68,676.
- **It set the safety colours.** This mix needed a 33% cushion to survive, the index fund alone 38%, and Reliance alone 41%. So green now starts at 40%, amber covers 15–40%, and red is below 15%.
- **It moved the warning to before the withdrawal.** Because six days is short, the withdraw screen now shows whether the amount would have survived 2020, before any money moves.

**Limits:** one crash, one sample portfolio, end-of-day prices, and no repayments. Automated tests pin the results so they can’t drift silently. [Play the replay](https://priyansh-2407.github.io/Loan_Against_Securities_Window_for_Broker_Companies/replay/).

## Business case

For a broker, this product earns interest income, keeps customers’ investments on the platform, and wins small loans that today go to costlier unsecured credit.

**How the broker makes money:**

- **Interest income.** A partner lender makes the loan and the broker earns a share of the interest as the distribution channel. The split depends on the partnership.
- **Investments stay put.** A customer who borrows instead of redeeming keeps their holdings, and the revenue they bring, on the platform.
- **Retention.** The app becomes useful at the moment someone needs cash, not only when markets are good.

**Winning small, short-term loans.** Investors with a sudden need of ₹25,000–₹2 lakh usually turn to a personal loan, a credit card or friends. A loan against investments is secured, so it can be cheaper and doesn’t need a strong credit history.

| Option | Typical cost | Catch |
| --- | --- | --- |
| Unsecured personal loan | 8.75%–24% a year, by credit score and income ([BankBazaar](https://bb.bankbazaar.com/personal-loan-interest-rate.html)) | Needs a good credit score; fixed EMIs |
| Loan against mutual funds | From about 10% a year ([SBI](https://sbi.co.in/web/yono/blog/loan-against-mutual-funds-at-sbi-a-quick-guide), [Tickertape](https://www.tickertape.in/blog/loans-against-mutual-funds-a-new-offering-from-tickertape/)) | Market falls can trigger a margin call |
| Friends and family | Often free | Social cost; 60% of respondents preferred a loan at up to 14% |

Some platforms don’t ask for a minimum credit score or income, so investors with no credit history can still borrow ([Tickertape](https://www.tickertape.in/blog/loans-against-mutual-funds-a-new-offering-from-tickertape/)). Interest is charged only on what’s drawn, and the loan can be repaid at any time.

**The limit: minimum loan size.** SBI and Bajaj Finance (via smallcase) set a ₹25,000 minimum loan ([SBI](https://sbi.co.in/portal/web/personal-banking/loans-against-mutual-fund-units), [smallcase](https://www.smallcase.com/learn/how-to-apply-for-loan-against-securities-on-smallcase/)), and Bajaj lists ₹50,000 as the minimum collateral ([Bajaj Finance](https://www.bajajfinserv.in/how-to-take-loan-against-mutual-fund)). At a 50% LTV, a ₹50,000 portfolio unlocks only ₹25,000. Lenders set minimums because a small loan costs nearly as much to set up as a large one. A fully digital flow could test whether ₹10,000 loans pay off.

**Why a lender should accept smaller loans.** The bet is that safer borrowers mean fewer forced sales, lower collection costs and more repeat borrowing. It needs testing with real lender data. The aim is to offer a cheaper option for needs people already have, not to create new borrowing.

## Metrics and experiment plan

The north star is the share of borrowers who borrow and stay safe: no forced sale within 90 days of borrowing. Only borrowers past 90 days count as safe, a forced sale counts straight away, and an open margin call is never safe.

**Conversion funnel.** The key ratio is tapped borrow → withdrew, because it isolates the flow this product changes.

1. Saw the offer
2. Tapped borrow
3. Finished or skipped the guide
4. Pledged
5. Withdrew

**Guardrails.** If any of these gets worse, growth isn’t worth it.

| Guardrail | Why it matters | Direction we want |
| --- | --- | --- |
| Average share of limit drawn at withdrawal | Tests whether the cushion stops people anchoring on the full limit | Down, or stable |
| Share of borrowers with cushion below 15% | People one bad week from a margin call | Down |
| Acted after a warning | Whether early warnings lead to a fix | Up |
| Share of borrowers with a margin call | The outcome the warnings exist to prevent | Down |
| Forced-sale rate | The failure the north star counts | Down |
| Help calls per borrower | Whether guidance is enough on its own | Down over time |

**Experiment: does the guide help?** Comparing people who finish the guide with people who skip it is biased, because they choose. A real test would randomly show half of first-time visitors the guide by default and half a skippable link.

- **Primary metric:** tapped borrow → withdrew.
- **Secondary:** share answering the 20% fall question correctly, and share of limit drawn.
- **Guardrail:** time to first withdrawal, so guidance doesn’t become friction.
- **Expected result:** higher conversion and more correct answers among guided users, with no rise in share of limit drawn.

The prototype already logs every event this needs (offer seen, tutorial started, completed or skipped, check answered, pledge, withdraw, alerts, fixes, margin calls). Its analytics screen shows the funnel and guardrails from taps in the browser; the “Sample data” view is made up for display and is not a result.

## Risks, compliance and limits

The main product risk is that warnings create false comfort: six days of notice in 2020 is short, so the safest lever is still how much people borrow.

| Risk | Mitigation |
| --- | --- |
| Early warnings read as a guarantee | Copy says “we’ll warn you early”, never “in time”; the withdraw screen shows the 2020 result before money moves |
| Lenders resist smaller average loans | Track forced sales and repeat borrowing next to volume; make the case with the north star |
| The safety cushion is read as advice | Show facts and the borrower’s own numbers only; the redeem vs borrow result is a labelled estimate |
| Fast crashes skip the amber stage | A red tier and a margin-call flow that shows exactly what would be sold, in the borrower’s order |
| Product drifts into trading leverage | No lending against futures and options or commodity ETFs, and no loans for trading margin |

**Compliance.** The lender makes the credit decision and has the final say on sales; the app says so. LTVs are set below RBI caps (75% for equity funds, 85% for debt funds, 60% for shares at banks), apart from the labelled demo margin-call level for shares. A real launch would need each lender’s key fact statement for rates, fees and the cure window.

**Limits of this work.** The research is 15 interviews in one city. The replay covers one crash and one portfolio. The lender, KYC, OTP and payments are simulated. Nothing has been tested with real users yet.

## What I’d do next

The first step is usability testing with real first-time borrowers, because the riskiest assumption is that guidance changes behaviour.

1. **Usability test with 5–8 of the original interviewees.** Watch them pledge and withdraw. Then ask the 20% fall question again and compare with their first answer.
2. **Offer the loan at the moment of redemption.** Since 47% didn’t know the option existed, show the redeem vs borrow comparison when someone taps redeem.
3. **Run the guide A/B test** described above, with share of limit drawn as the guardrail.
4. **Replay more crashes** (2008, 2022) and more portfolio mixes, to check whether the 40% green line holds.
5. **Record the tutorial video** in Hindi and English, and test it with people who say they are not confident on a phone.
6. **Talk to a lender’s risk team** about the cushion and sell-order data. I tracked the same numbers from the lender’s side at 360 ONE Prime, so I’d test whether earlier warnings lower their collection costs.

## Links and sources

- [Live prototype](https://priyansh-2407.github.io/Loan_Against_Securities_Window_for_Broker_Companies/) (best on a phone)
- [2020 crash replay](https://priyansh-2407.github.io/Loan_Against_Securities_Window_for_Broker_Companies/replay/)
- [Code and README on GitHub](https://github.com/priyansh-2407/Loan_Against_Securities_Window_for_Broker_Companies)
- [Full research notes](https://github.com/priyansh-2407/Loan_Against_Securities_Window_for_Broker_Companies/blob/main/docs/RESEARCH.md)
- [Bajaj Finance: loan against securities guide](https://www.bajajfinserv.in/service-guides/know-your-loan-against-securities) and [Mirae Asset: what is a margin call](https://www.miraeassetfin.com/blogs/loan-against-mutual-funds-and-shares/what-is-a-margin-call-in-loan-against-securities.html), for how lenders measure a shortfall
- Price data: [mfapi.in](https://www.mfapi.in/) for mutual fund NAVs and Yahoo Finance for shares and the REIT
