/**
 * Loan account helpers: balance history, monthly interest debits, and the
 * one-tap fixes the dashboard offers (repay to a safe cushion, what pledging more adds).
 *
 * Interest is debited on the 1st of each month for the days since the last debit.
 * Example: ₹1,00,000 drawn on 10 Jan → debit on 1 Feb for 22 days = 22 × ₹28.77 = ₹632.88.
 */
import { CONFIG, type Config } from "@/config/defaults";
import { collateral, freeUnits, pledgeAll, type PledgedUnits } from "./collateral";
import { eligibleLimit, isEligible } from "./eligibility";
import { accrue, type BalancePoint } from "./interest";
import { round2 } from "./money";
import type { Holding } from "./types";

/** The subset of a ledger entry the maths needs. */
export interface LedgerEntry {
  date: string;
  type: string;
  amount: number;
}

/** Entries that change what is owed: withdrawals add; repayments, forced sales and swept credit reduce. */
const SIGN: Record<string, number> = { withdraw: 1, repay: -1, forced_sale: -1, credit_principal: -1 };

/** Drawn balance over time, one point per date that changed it (same-day entries merged). */
export function balanceHistory(ledger: readonly LedgerEntry[]): BalancePoint[] {
  const points: BalancePoint[] = [];
  let drawn = 0;
  for (const e of [...ledger].sort((a, b) => a.date.localeCompare(b.date))) {
    const sign = SIGN[e.type];
    if (!sign) continue;
    drawn = Math.max(0, round2(drawn + sign * e.amount));
    const last = points[points.length - 1];
    if (last && last.date === e.date) last.drawn = drawn;
    else points.push({ date: e.date, drawn });
  }
  return points;
}

/** First day of the month after `iso`: the next interest debit date. */
export function nextDebitDate(iso: string): string {
  const [y, m] = iso.split("-").map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
}

/** Debit dates (1st of each month) after `from` and on or before `to`. */
export function debitDatesBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = nextDebitDate(from); d <= to; d = nextDebitDate(d)) out.push(d);
  return out;
}

/** Interest to debit on `debitDate`, for the days since `since` (the last debit or first withdrawal). */
export function interestDue(ledger: readonly LedgerEntry[], since: string, debitDate: string, cfg: Config = CONFIG): number {
  return accrue(balanceHistory(ledger), since, debitDate, cfg.annualRate);
}

/**
 * Smallest repayment that brings the cushion back to `target` (40%, where green starts, by default).
 * Cushion = 1 − drawn ÷ margin-call limit, so drawn must fall to that limit × (1 − target).
 * Example: margin-call limit ₹2,00,000, drawn ₹1,80,000 → ₹1,80,000 − ₹1,20,000 = ₹60,000.
 */
export function repayToSafe(drawn: number, callLimit: number, target: number = CONFIG.band.green): number {
  return Math.max(0, Math.ceil(drawn - callLimit * (1 - target)));
}

/**
 * What pledging everything still free would add to the limit: new holdings AND extra units of
 * holdings that are already partly pledged. `ids` lists the holdings with free units.
 * Example: 150 units of a ₹100 equity fund, 100 pledged → 50 free × ₹100 × 50% = ₹2,500.
 */
export function pledgeMorePotential(
  holdings: Holding[],
  pledged: PledgedUnits,
  cfg: Config = CONFIG,
): { ids: string[]; adds: number } {
  const ids = holdings.filter((h) => isEligible(h, cfg) && freeUnits(h, pledged) > 0).map((h) => h.id);
  const all = holdings.map((h) => h.id);
  const limitWith = (p: PledgedUnits) => eligibleLimit(collateral(holdings, p), all, cfg);
  return { ids, adds: round2(limitWith(pledgeAll(holdings, pledged)) - limitWith(pledged)) };
}

/** Loan-to-value: what you owe as a share of what you've pledged (0 if nothing pledged). */
export function loanToValue(drawn: number, pledgedValue: number): number {
  return pledgedValue > 0 ? drawn / pledgedValue : 0;
}
