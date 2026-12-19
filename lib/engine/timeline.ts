/** "What happens next" on a loan: the next dates that matter, soonest first. */
import { CONFIG, type Config } from "@/config/defaults";
import { accrue } from "./interest";
import { balanceHistory, nextDebitDate, type LedgerEntry } from "./loan";
import { nextPayoutDate, quarterlyPayout } from "./payouts";
import { cureDeadline } from "./risk";
import type { Holding } from "./types";

export interface UpcomingEvent {
  type: "deadline" | "interest" | "payout";
  date: string;
  /** Interest or payout in ₹. A deadline has no amount of its own. */
  amount: number;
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
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
