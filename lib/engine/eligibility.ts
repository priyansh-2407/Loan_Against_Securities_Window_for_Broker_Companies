/**
 * Eligibility: how much you can borrow against each holding.
 *
 * LTV (loan-to-value) = how much you can borrow for every ₹100 you pledge.
 * An equity fund at 50% LTV: pledge ₹100 → borrow up to ₹50.
 *
 * Each asset class has two LTVs:
 *  - lending LTV (50% for equity funds): the most you can withdraw;
 *  - margin-call LTV (60%): a margin call fires only when the loan goes above this share
 *    of the value. The gap is the lender's buffer against everyday dips.
 */
import { CONFIG, type Config } from "@/config/defaults";
import type { AssetKind, Holding } from "./types";

export function ltvFor(kind: AssetKind, cfg: Config = CONFIG): number {
  return cfg.ltv[kind];
}

/** Margin-call LTV: the loan may rise to this share of the value before a margin call. */
export function callLtvFor(kind: AssetKind, cfg: Config = CONFIG): number {
  return cfg.callLtv[kind];
}

/**
 * How far a holding can fall before a margin call, if you borrow everything it allows.
 * Equity fund: lend ₹50, margin call at ₹60 per ₹100 → 1 − 50 ÷ 60 = 16.7%.
 */
export function fallAtFullLimit(kind: AssetKind, cfg: Config = CONFIG): number {
  return cfg.callLtv[kind] > 0 ? 1 - cfg.ltv[kind] / cfg.callLtv[kind] : 0;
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

/** What this holding adds to the margin-call limit if pledged: value × margin-call LTV. */
export function callAmount(h: Holding, cfg: Config = CONFIG): number {
  return isEligible(h, cfg) ? holdingValue(h) * callLtvFor(h.kind, cfg) : 0;
}

/**
 * Margin-call limit = Σ value × margin-call LTV of the pledged holdings.
 * A margin call fires when the loan goes above this. Not capped at ₹1 crore:
 * it measures collateral, not how much we lend.
 * Example: ₹2L equity fund pledged → lend up to ₹1L (50%), margin call above ₹1.2L (60%).
 */
export function callLimit(holdings: Holding[], pledgedIds: readonly string[], cfg: Config = CONFIG): number {
  const pledged = new Set(pledgedIds);
  return holdings.filter((h) => pledged.has(h.id)).reduce((acc, h) => acc + callAmount(h, cfg), 0);
}
