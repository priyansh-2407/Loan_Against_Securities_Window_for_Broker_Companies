/** The cached 2020 prices (real data, refreshed with `npm run prices`) and the replay set-up. */
import data from "@/data/cache/crash-2020.json";
import type { Config } from "@/config/defaults";
import { replay, type PriceSeries, type ReplayResult } from "@/lib/engine";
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
