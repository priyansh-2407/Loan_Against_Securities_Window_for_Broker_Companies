/**
 * Interest and payout credit.
 *
 * Interest is simple and daily, only on what you have drawn (not on your limit):
 *   daily interest = drawn × annual rate ÷ 365
 *   ₹1,00,000 at 10.5% → ₹28.77 a day → ₹863.01 for 30 days.
 * It is debited monthly.
 *
 * REIT/InvIT payouts (F7) can go into an "interest credit" balance. Each monthly
 * debit uses the credit first, then the bank. Payouts can HELP cover interest;
 * the loan never "pays itself".
 */
import { CONFIG, type Config } from "@/config/defaults";
import { addMonths, daysBetween } from "./dates";
import { round2 } from "./money";
import type { CreditBucket, PayoutMode } from "./types";

export function dailyInterest(drawn: number, rate: number = CONFIG.annualRate): number {
  return (drawn * rate) / 365;
}

/** A change in the drawn balance: from `date` onwards, the balance is `drawn`. */
export interface BalancePoint {
  date: string;
  drawn: number;
}

/**
 * Interest accrued from `from` (inclusive) to `to` (exclusive), given the balance history.
 * Each day is charged on the balance in force that day.
 */
export function accrue(
  history: readonly BalancePoint[],
  from: string,
  to: string,
  rate: number = CONFIG.annualRate,
): number {
  const points = [...history].sort((a, b) => a.date.localeCompare(b.date));
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const segStart = points[i].date > from ? points[i].date : from;
    const nextDate = i + 1 < points.length ? points[i + 1].date : to;
    const segEnd = nextDate < to ? nextDate : to;
    const days = daysBetween(segStart, segEnd);
    if (days > 0) total += dailyInterest(points[i].drawn, rate) * days;
  }
  return round2(total);
}

/** Rough monthly interest for copy like "covers your next 1.5 months": drawn × rate ÷ 12. */
export function monthlyInterest(drawn: number, rate: number = CONFIG.annualRate): number {
  return (drawn * rate) / 12;
}

export function creditTotal(credit: readonly CreditBucket[]): number {
  return round2(credit.reduce((a, b) => a + b.amount, 0));
}

/** Monthly debit: use the oldest credit first, then the bank for the rest. */
export function applyMonthlyDebit(
  due: number,
  credit: readonly CreditBucket[],
): { fromCredit: number; fromBank: number; credit: CreditBucket[] } {
  let remaining = due;
  const left: CreditBucket[] = [];
  for (const b of [...credit].sort((a, c) => a.date.localeCompare(c.date))) {
    const use = Math.min(b.amount, remaining);
    remaining -= use;
    if (b.amount - use > 0.005) left.push({ ...b, amount: round2(b.amount - use) });
  }
  return { fromCredit: round2(due - remaining), fromBank: round2(remaining), credit: left };
}

/**
 * A REIT/InvIT payout arrives.
 * off → goes to your bank as usual; otherwise → added to the interest credit.
 */
export function sweepPayout(
  mode: PayoutMode,
  credit: readonly CreditBucket[],
  payout: number,
  date: string,
): { credit: CreditBucket[]; toBank: number } {
  if (mode === "off") return { credit: [...credit], toBank: payout };
  return { credit: [...credit, { amount: payout, date }], toBank: 0 };
}

/**
 * "Cover interest and reduce loan": credit unused for more than 3 months
 * goes to principal instead of sitting idle.
 */
export function creditToPrincipal(
  mode: PayoutMode,
  credit: readonly CreditBucket[],
  today: string,
  cfg: Config = CONFIG,
): { credit: CreditBucket[]; toPrincipal: number } {
  if (mode !== "interest_and_principal") return { credit: [...credit], toPrincipal: 0 };
  const keep: CreditBucket[] = [];
  let toPrincipal = 0;
  for (const b of credit) {
    const ageLimit = addMonths(b.date, cfg.creditToPrincipalAfterMonths);
    if (today >= ageLimit) toPrincipal += b.amount;
    else keep.push(b);
  }
  return { credit: keep, toPrincipal: round2(toPrincipal) };
}

/** How many months of interest the credit covers: ₹1,800 ÷ ₹1,200 → 1.5. */
export function creditCoverMonths(credit: number, monthly: number): number {
  if (monthly <= 0) return 0;
  return Math.floor((credit / monthly) * 10) / 10;
}

/** On closing the loan, any leftover credit is refunded to the bank. */
export function closureRefund(credit: readonly CreditBucket[]): number {
  return creditTotal(credit);
}
