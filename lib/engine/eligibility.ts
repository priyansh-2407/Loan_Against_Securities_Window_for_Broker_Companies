/**
 * Eligibility: how much you can borrow against each holding.
 *
 * LTV (loan-to-value) = how much you can borrow for every ₹100 you pledge.
 * An equity fund at 50% LTV: pledge ₹100 → borrow up to ₹50.
 */
import { CONFIG, type Config } from "@/config/defaults";
import type { AssetKind, Holding } from "./types";

export function ltvFor(kind: AssetKind, cfg: Config = CONFIG): number {
  return cfg.ltv[kind];
}

/** F&O and commodity ETFs have LTV 0: never eligible, never lent against. */
export function isEligible(h: Holding, cfg: Config = CONFIG): boolean {
  return ltvFor(h.kind, cfg) > 0 && h.units > 0 && h.price > 0;
}

/** Holding value = units × latest price (NAV for mutual funds). */
export function holdingValue(h: Holding): number {
  return h.units * h.price;
}

/** What this one holding would add to your limit if pledged: value × LTV. */
export function eligibleAmount(h: Holding, cfg: Config = CONFIG): number {
  return isEligible(h, cfg) ? holdingValue(h) * ltvFor(h.kind, cfg) : 0;
}

/**
 * Eligible limit = sum of eligible amounts of the PLEDGED holdings,
 * capped at ₹1 crore per individual.
 */
export function eligibleLimit(
  holdings: Holding[],
  pledgedIds: readonly string[],
  cfg: Config = CONFIG,
): number {
  const pledged = new Set(pledgedIds);
  const sum = holdings
    .filter((h) => pledged.has(h.id))
    .reduce((acc, h) => acc + eligibleAmount(h, cfg), 0);
  return Math.min(sum, cfg.maxLimit);
}

/** Value of the pledged holdings (the collateral). */
export function pledgedValue(holdings: Holding[], pledgedIds: readonly string[]): number {
  const pledged = new Set(pledgedIds);
  return holdings.filter((h) => pledged.has(h.id)).reduce((acc, h) => acc + holdingValue(h), 0);
}
