/** "What happens next" on a loan: the next dates that matter, soonest first. */
import { CONFIG, type Config } from "@/config/defaults";
import { addMonths } from "./dates";
import { accrue } from "./interest";
import { balanceHistory, nextDebitDate, type LedgerEntry } from "./loan";
import { nextPayoutDate, quarterlyPayout } from "./payouts";
import { cureDeadline } from "./risk";
import type { Holding } from "./types";

export interface UpcomingEvent {
  type: "deadline" | "interest" | "payout" | "renewal";
  date: string;
  /** Interest or payout in ₹; for a renewal, the amount owed today. A deadline has no amount of its own. */
  amount: number;
}

/**
 * The day the current term ends: 12, 24, 36… months after the limit was first approved (the first
 * pledge; pledging more doesn't restart it). The demo lender renews each time, so this is always a
 * future date. Counted from the start each time, so a 29 Feb start doesn't drift.
 */
export function termEnd(start: string, today: string, cfg: Config = CONFIG): string {
  let n = 1;
  while (addMonths(start, cfg.termMonths * n) <= today) n++;
  return addMonths(start, cfg.termMonths * n);
}

/** When the loan term began: the first pledge, or null if nothing was ever pledged. */
export function termStart(ledger: readonly LedgerEntry[]): string | null {
  return ledger.find((e) => e.type === "pledge")?.date ?? null;
}

export function upcomingEvents(
  s: {
    holdings: Holding[];
    pledgedIds: readonly string[];
    drawn: number;
    ledger: readonly LedgerEntry[];
    marginCallStart: string | null;
    lastDebitDate: string | null;
  },
  today: string,
  cfg: Config = CONFIG,
): UpcomingEvent[] {
  if (s.drawn <= 0) return [];
  const out: UpcomingEvent[] = [];
  if (s.marginCallStart) out.push({ type: "deadline", date: cureDeadline(s.marginCallStart, cfg), amount: 0 });
  const debit = nextDebitDate(today);
  out.push({
    type: "interest",
    date: debit,
    amount: accrue(balanceHistory(s.ledger), s.lastDebitDate ?? today, debit, cfg.annualRate),
  });
  const payout = quarterlyPayout(s.holdings, s.pledgedIds);
  if (payout > 0) out.push({ type: "payout", date: nextPayoutDate(today, cfg), amount: payout });
  const start = termStart(s.ledger);
  if (start) out.push({ type: "renewal", date: termEnd(start, today, cfg), amount: s.drawn });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
