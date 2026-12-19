/** The cached 2020 prices (real data, refreshed with `npm run prices`) and the replay set-up. */
import data from "@/data/cache/crash-2020.json";
import { CONFIG, type Config } from "@/config/defaults";
import { isEligible, replay, worstFall, type Holding, type PriceSeries, type ReplayResult } from "@/lib/engine";
import { DEMO_PORTFOLIO } from "./portfolio";

// JSON arrays come in as (string | number)[][]; the download script checks each [date, price] pair.
const prices = Object.fromEntries(
  Object.entries(data.series).map(([id, s]) => [id, s.prices as unknown as PriceSeries]),
);

/** Days the market was open, from 1 Jan 2020. */
const dates = prices.nifty.map(([d]) => d).filter((d) => d >= "2020-01-01");

/** Same as the app's default pledge: everything eligible except the liquid fund, kept as a reserve. */
const pledgedIds = ["nifty", "flexi", "reliance", "embassy"];

/** 90% is included because it's where notice is shortest: the least flattering case. */
export const DRAW_SHARES = [0.5, 0.7, 0.9, 1] as const;

export function crash2020(drawShare: number, cfg?: Config): ReplayResult {
  return replay({ holdings: DEMO_PORTFOLIO, pledgedIds, prices, dates, drawShare }, cfg);
}

/**
 * How far the margin-call limit of THESE pledged holdings would have fallen in the 2020 crash.
 * Null if nothing is pledged or we have no 2020 prices for one of them: then the app makes no claim.
 * Pass collateral(), so only pledged units count.
 */
export function crashFall(backing: readonly Holding[]): number | null {
  const held = backing.filter((h) => isEligible(h));
  if (held.length === 0 || held.some((h) => !prices[h.id])) return null;
  return worstFall(held, prices, dates);
}

/**
 * Cushion where green starts: 40%, or higher if this mix fell further in 2020 (rounded up to a whole %).
 * So green always means "this loan would have survived". Reliance alone: 41.4% → 42%.
 */
export function safeLevel(fall: number | null): number {
  return Math.max(CONFIG.band.green, fall === null ? 0 : Math.ceil(fall * 100) / 100);
}
