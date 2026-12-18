/**
 * Crash replay (F8): replay real daily prices and measure how much advance
 * warning our early alert (cushion < 15%) gives before the margin call (cushion < 0).
 *
 * Setup: on day 0 the user pledges everything and draws `drawPct` of the lending limit.
 * The drawn amount stays fixed (we ignore interest over a few months);
 * each day the margin-call limit moves with prices, and the cushion is measured against it.
 */
import { CONFIG, type Config } from "@/config/defaults";
import { daysBetween } from "./dates";
import { callLimit, eligibleLimit, pledgedValue } from "./eligibility";
import { alertTier, cushion } from "./risk";
import type { Holding } from "./types";

export interface PricePoint {
  date: string;
  price: number;
}

export interface ReplayDay {
  date: string;
  value: number;
  /** Lending limit that day (what could be withdrawn). */
  limit: number;
  /** Margin-call limit that day: the loan must stay under this. */
  callLimit: number;
  drawn: number;
  cushion: number;
  /** Actual LTV of the loan: drawn ÷ collateral value. */
  ltv: number;
  /** Margin-call line as an LTV: callLimit ÷ value (the weighted margin-call LTV). */
  maxLtv: number;
}

export interface ReplayResult {
  days: ReplayDay[];
  drawn: number;
  earlyWarningDate: string | null;
  marginCallDate: string | null;
  /** Trading days between the warning and the margin call (null if either never happens). */
  tradingDaysOfWarning: number | null;
  calendarDaysOfWarning: number | null;
  /** Lowest cushion over the window. */
  worstCushion: number;
}

/**
 * Line up several price series on one calendar of dates.
 * MF NAVs and exchange prices have different holidays, so a missing day
 * carries the last known price forward. Dates before a series starts use its first price.
 */
export function alignSeries(series: Record<string, PricePoint[]>): {
  dates: string[];
  prices: Record<string, number[]>;
} {
  const dates = [...new Set(Object.values(series).flatMap((s) => s.map((p) => p.date)))].sort();
  const prices: Record<string, number[]> = {};
  for (const [id, s] of Object.entries(series)) {
    const sorted = [...s].sort((a, b) => a.date.localeCompare(b.date));
    let j = 0;
    let last = sorted[0]?.price ?? 0;
    prices[id] = dates.map((d) => {
      while (j < sorted.length && sorted[j].date <= d) last = sorted[j++].price;
      return last;
    });
  }
  return { dates, prices };
}

export function replay(
  holdings: Holding[],
  series: Record<string, PricePoint[]>,
  drawPct: number,
  cfg: Config = CONFIG,
): ReplayResult {
  const ids = holdings.filter((h) => series[h.id]?.length).map((h) => h.id);
  const { dates, prices } = alignSeries(Object.fromEntries(ids.map((id) => [id, series[id]])));
  const used = holdings.filter((h) => ids.includes(h.id));

  const dayHoldings = (i: number) => used.map((h) => ({ ...h, price: prices[h.id][i] }));
  const limit0 = dates.length ? eligibleLimit(dayHoldings(0), ids, cfg) : 0;
  const drawn = limit0 * drawPct;

  const days: ReplayDay[] = dates.map((date, i) => {
    const hs = dayHoldings(i);
    const value = pledgedValue(hs, ids);
    const call = callLimit(hs, ids, cfg);
    return {
      date,
      value,
      limit: eligibleLimit(hs, ids, cfg),
      callLimit: call,
      drawn,
      cushion: cushion(drawn, call),
      ltv: value > 0 ? drawn / value : 0,
      maxLtv: value > 0 ? call / value : 0,
    };
  });

  const warnIdx = days.findIndex((d) => alertTier(d.cushion, cfg) !== "none");
  const callIdx = days.findIndex((d) => d.cushion < 0);
  const both = warnIdx >= 0 && callIdx >= 0;
  return {
    days,
    drawn,
    earlyWarningDate: warnIdx >= 0 ? days[warnIdx].date : null,
    marginCallDate: callIdx >= 0 ? days[callIdx].date : null,
    tradingDaysOfWarning: both ? callIdx - warnIdx : null,
    calendarDaysOfWarning: both ? daysBetween(days[warnIdx].date, days[callIdx].date) : null,
    worstCushion: days.reduce((m, d) => Math.min(m, d.cushion), Infinity),
  };
}
