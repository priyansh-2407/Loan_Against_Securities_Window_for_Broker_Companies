/**
 * REIT/InvIT payouts (F7) and the loan's day-by-day timeline.
 *
 * Pledged REIT/InvIT units keep earning a quarterly payout (distribution per unit × units).
 * The borrower can let it HELP cover interest. It never "pays off the loan by itself".
 *
 * advanceLoan() is the one place where time passes. It walks one day at a time so things
 * always happen in the right order. On any given day:
 *   1. forced sale, if a margin call's cure window has run out
 *   2. payout arrives (so it can help with a debit on the same day)
 *   3. monthly interest debit on the 1st: credit first, then the bank
 *   4. "reduce loan" mode: credit unused for 3 months goes to principal
 *   5. if nothing is owed any more, leftover credit is refunded
 */
import { CONFIG, type Config } from "@/config/defaults";
import { addDays } from "./dates";
import { eligibleLimit } from "./eligibility";
import { applyMonthlyDebit, creditToPrincipal, creditTotal, monthlyInterest, sweepPayout } from "./interest";
import { interestDue, type LedgerEntry } from "./loan";
import { round2 } from "./money";
import { cureDeadline } from "./risk";
import { planForcedSale } from "./sellOrder";
import type { CreditBucket, Holding, PayoutMode } from "./types";

/** Pledged holdings that pay out. Unpledged units keep paying into the bank as usual. */
export function payoutHoldings<H extends Holding>(holdings: H[], pledgedIds: readonly string[]): H[] {
  return holdings.filter((h) => pledgedIds.includes(h.id) && h.units > 0 && (h.payoutPerUnit ?? 0) > 0);
}

/** One quarter's payout: 150 units × ₹6.00 = ₹900. */
export function quarterlyPayout(holdings: Holding[], pledgedIds: readonly string[]): number {
  return round2(payoutHoldings(holdings, pledgedIds).reduce((a, h) => a + h.units * (h.payoutPerUnit ?? 0), 0));
}

export function isPayoutDay(iso: string, cfg: Config = CONFIG): boolean {
  const [, m, d] = iso.split("-").map(Number);
  return d === cfg.payout.day && (cfg.payout.months as readonly number[]).includes(m);
}

/** The first payout date after `iso`. */
export function nextPayoutDate(iso: string, cfg: Config = CONFIG): string {
  let d = addDays(iso, 1);
  while (!isPayoutDay(d, cfg)) d = addDays(d, 1);
  return d;
}

export interface PayoutOutlook {
  quarterly: number;
  monthlyInterest: number;
  /** Share of a quarter's interest one payout covers, 0…1. */
  share: number;
  /** Credit left after 3 months of interest. Only this could ever reduce the loan. */
  leftover: number;
}

export function payoutOutlook(
  holdings: Holding[],
  pledgedIds: readonly string[],
  drawn: number,
  cfg: Config = CONFIG,
): PayoutOutlook {
  const quarterly = quarterlyPayout(holdings, pledgedIds);
  const monthly = monthlyInterest(drawn, cfg.annualRate);
  const threeMonths = monthly * 3;
  return {
    quarterly,
    monthlyInterest: round2(monthly),
    share: threeMonths > 0 ? Math.min(1, quarterly / threeMonths) : 0,
    leftover: Math.max(0, round2(quarterly - threeMonths)),
  };
}

export type TimelineType = "forced_sale" | "payout" | "interest" | "credit_principal" | "credit_refund";

export interface TimelineEntry extends LedgerEntry {
  type: TimelineType;
  holdingId?: string;
  units?: number;
  /** Interest only: how much of `amount` came from payout credit (the rest from the bank). */
  fromCredit?: number;
}

/**
 * Closing the loan: interest up to today is settled (credit first, then bank) and any
 * credit left over is refunded.
 * Example: ₹500 interest due, ₹1,800 credit → ₹500 from credit, ₹1,300 refunded.
 */
export function closeOut(
  ledger: readonly LedgerEntry[],
  since: string | null,
  date: string,
  credit: readonly CreditBucket[],
  cfg: Config = CONFIG,
): { entries: TimelineEntry[]; due: number; fromCredit: number; refund: number } {
  const due = since ? interestDue(ledger, since, date, cfg) : 0;
  const paid = applyMonthlyDebit(due, credit);
  const refund = creditTotal(paid.credit);
  const entries: TimelineEntry[] = [];
  if (due > 0) entries.push({ date, type: "interest", amount: due, fromCredit: paid.fromCredit });
  if (refund > 0) entries.push({ date, type: "credit_refund", amount: refund });
  return { entries, due, fromCredit: paid.fromCredit, refund };
}

export interface TimelineState<H extends Holding = Holding> {
  /** What backs the loan: pass collateral(), so unpledged units are never sold. */
  holdings: H[];
  pledgedIds: readonly string[];
  sellOrder: readonly string[];
  drawn: number;
  ledger: readonly LedgerEntry[];
  credit: readonly CreditBucket[];
  payoutMode: PayoutMode;
  marginCallStart: string | null;
  lastDebitDate: string | null;
}

export interface TimelineResult<H extends Holding = Holding> {
  holdings: H[];
  drawn: number;
  credit: CreditBucket[];
  marginCallStart: string | null;
  lastDebitDate: string | null;
  /** New ledger entries, in the order they happened. */
  entries: TimelineEntry[];
  sold: { total: number; uncovered: number; date: string } | null;
}

/** Move the loan from `from` to `to`. Prices stay where they are while time passes. */
export function advanceLoan<H extends Holding>(
  s: TimelineState<H>,
  from: string,
  to: string,
  cfg: Config = CONFIG,
): TimelineResult<H> {
  let { holdings, drawn, marginCallStart, lastDebitDate } = s;
  let credit = [...s.credit];
  let sold: TimelineResult<H>["sold"] = null;
  const entries: TimelineEntry[] = [];
  const ledger = () => [...s.ledger, ...entries];

  for (let day = addDays(from, 1); day <= to; day = addDays(day, 1)) {
    const owedAtStart = drawn > 0;

    if (marginCallStart && cureDeadline(marginCallStart, cfg) <= day) {
      // The call runs until the loan is back within the LENDING limit, so that's what decides a sale.
      if (drawn - eligibleLimit(holdings, s.pledgedIds, cfg) > 0.005) {
        const plan = planForcedSale(holdings, s.sellOrder, s.pledgedIds, drawn, cfg, true);
        for (const x of plan.sales) {
          entries.push({ date: day, type: "forced_sale", amount: x.proceeds, holdingId: x.holdingId, units: x.units });
        }
        holdings = plan.holdingsAfter as H[];
        drawn = plan.loanAfter;
        sold = { total: plan.totalProceeds, uncovered: plan.uncovered, date: day };
      }
      marginCallStart = null;
    }

    // With nothing owed there is no interest to cover, so payouts go to the bank as usual.
    if (drawn > 0 && isPayoutDay(day, cfg)) {
      const amount = quarterlyPayout(holdings, s.pledgedIds);
      if (amount > 0 && s.payoutMode !== "off") {
        credit = sweepPayout(s.payoutMode, credit, amount, day).credit;
        entries.push({ date: day, type: "payout", amount });
      }
    }

    if (lastDebitDate && day.endsWith("-01")) {
      const due = interestDue(ledger(), lastDebitDate, day, cfg);
      if (due > 0) {
        const paid = applyMonthlyDebit(due, credit);
        credit = paid.credit;
        entries.push({ date: day, type: "interest", amount: due, fromCredit: paid.fromCredit });
      }
      lastDebitDate = day;
    }

    const swept = creditToPrincipal(s.payoutMode, credit, day, cfg);
    if (drawn > 0 && swept.toPrincipal > 0) {
      const used = Math.min(drawn, swept.toPrincipal);
      const extra = round2(swept.toPrincipal - used);
      credit = extra > 0 ? [...swept.credit, { amount: extra, date: day }] : swept.credit;
      drawn = round2(drawn - used);
      entries.push({ date: day, type: "credit_principal", amount: used });
    }

    if (owedAtStart && drawn <= 0) {
      entries.push(...closeOut(ledger(), lastDebitDate, day, credit, cfg).entries);
      credit = [];
      lastDebitDate = day;
    }
  }
  return { holdings, drawn, credit, marginCallStart, lastDebitDate, entries, sold };
}
