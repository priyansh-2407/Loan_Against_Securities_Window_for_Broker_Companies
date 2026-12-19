/**
 * Crash replay (F8): run a loan through real historical prices, day by day.
 *
 * Method, kept deliberately simple so it can be explained:
 * - Each holding starts at its demo value on the first day, then moves by the real % change.
 *   Example: demo price ₹200, real price 80 → 60 (−25%), so the replay price goes ₹200 → ₹150.
 * - The loan is drawn on day one as a share of the limit (50%, 70%, 100%) and doesn't change:
 *   nobody repays, pledges or is sold, so we see what the warnings alone would have done.
 * - Only prices up to that day are used. A fund's NAV comes out in the evening, so "warning day"
 *   means after that day's close.
 */
import { CONFIG, type Config } from "@/config/defaults";
import { daysBetween } from "./dates";
import { callLimit, eligibleLimit, pledgedValue } from "./eligibility";
import { repayToSafe } from "./loan";
import { alertTier, cushion } from "./risk";
import type { Holding } from "./types";

/** [date, price] pairs, oldest first. */
export type PriceSeries = readonly (readonly [string, number])[];

export interface ReplayDay {
  date: string;
  /** Value of the pledged holdings. */
  value: number;
  /** Loan ÷ value. */
  ltv: number;
  /** The LTV at which a margin call fires (moves slightly as the mix of holdings changes). */
  callLtv: number;
  cushion: number;
  shortfall: number;
}

export interface ReplayResult {
  drawn: number;
  days: ReplayDay[];
  /** First day the cushion was below the early-warning level. */
  warnDate: string | null;
  /** First day the loan was above the margin-call limit. */
  callDate: string | null;
  /** Calendar days from the warning to the margin call; null if either never happened. */
  advanceDays: number | null;
  worst: ReplayDay;
  /**
   * If the borrower had followed the app's fix once, on warning day: repay enough to get back to a
   * safe cushion. `callDate` is when a margin call would still have come, or null if avoided.
   */
  ifActed: { repay: number; callDate: string | null } | null;
  /**
   * Start of the unbroken warning that led to the margin call. Later than `warnDate` when prices
   * recovered for a while and the first warning switched off again, so we never overstate the notice.
   */
  steadyFrom: string | null;
  steadyDays: number | null;
}

/** Last price on or before `date` (markets and funds skip different holidays). */
export function priceOn(series: PriceSeries, date: string): number | null {
  let found: number | null = null;
  for (const [d, p] of series) {
    if (d > date) break;
    found = p;
  }
  return found;
}

/**
 * The biggest fall in the MARGIN-CALL limit these holdings would have seen over `dates`, from day one.
 * A loan survives if its cushion on day one is at least this: the limit then never drops below the loan.
 * Example: limit ₹1,20,000 falls at worst to ₹80,000 → 33.3%. A 35% cushion survives, 30% doesn't.
 */
export function worstFall(
  holdings: readonly Holding[],
  prices: Readonly<Record<string, PriceSeries>>,
  dates: readonly string[],
  cfg: Config = CONFIG,
): number {
  const ids = holdings.map((h) => h.id);
  const limits = dates.map((date) =>
    callLimit(
      holdings.map((h) => ({ ...h, price: h.price * (priceOn(prices[h.id], date)! / priceOn(prices[h.id], dates[0])!) })),
      ids,
      cfg,
    ),
  );
  return limits[0] > 0 ? Math.max(0, 1 - Math.min(...limits) / limits[0]) : 0;
}

export function replay(
  input: {
    holdings: readonly Holding[];
    pledgedIds: readonly string[];
    prices: Readonly<Record<string, PriceSeries>>;
    /** Days to replay, oldest first. The loan is drawn on the first. */
    dates: readonly string[];
    /** Share of the day-one limit drawn, e.g. 0.7. */
    drawShare: number;
  },
  cfg: Config = CONFIG,
): ReplayResult {
  const { pledgedIds, prices, dates, drawShare } = input;
  const pledged = input.holdings.filter((h) => pledgedIds.includes(h.id));
  const start = new Map(
    pledged.map((h) => {
      const p = prices[h.id] && priceOn(prices[h.id], dates[0]);
      if (!p) throw new Error(`No price for ${h.id} on ${dates[0]}`);
      return [h.id, p] as const;
    }),
  );
  const drawn = eligibleLimit(pledged, pledgedIds, cfg) * drawShare;
  const days = dates.map((date): ReplayDay => {
    const now = pledged.map((h) => ({ ...h, price: h.price * (priceOn(prices[h.id], date)! / start.get(h.id)!) }));
    const value = pledgedValue(now, pledgedIds);
    const limit = callLimit(now, pledgedIds, cfg);
    return {
      date,
      value,
      ltv: drawn / value,
      callLtv: limit / value,
      cushion: cushion(drawn, limit),
      shortfall: Math.max(0, drawn - limit),
    };
  });
  const warnDate = days.find((d) => alertTier(d.cushion, cfg) !== "none")?.date ?? null;
  const callDate = days.find((d) => d.cushion < 0)?.date ?? null;
  const warnDay = days.find((d) => d.date === warnDate);
  let ifActed: ReplayResult["ifActed"] = null;
  if (warnDay) {
    const repay = repayToSafe(drawn, warnDay.value * warnDay.callLtv, cfg.band.green);
    const still = days.find((d) => d.date > warnDay.date && drawn - repay > d.value * d.callLtv);
    ifActed = { repay, callDate: still?.date ?? null };
  }
  let steadyFrom: string | null = null;
  for (let i = days.findIndex((d) => d.date === callDate); i >= 0 && alertTier(days[i].cushion, cfg) !== "none"; i--) {
    steadyFrom = days[i].date;
  }
  return {
    ifActed,
    steadyFrom,
    steadyDays: steadyFrom && callDate ? daysBetween(steadyFrom, callDate) : null,
    drawn,
    days,
    warnDate,
    callDate,
    advanceDays: warnDate && callDate ? daysBetween(warnDate, callDate) : null,
    worst: days.reduce((a, b) => (b.cushion < a.cushion ? b : a)),
  };
}
