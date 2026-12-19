/** Portfolio overview for the home screen: total value, gain since purchase, and the split. */
import { collateral, type PledgedUnits } from "./collateral";
import { holdingValue, isEligible } from "./eligibility";
import { round2 } from "./money";
import type { Holding } from "./types";

export interface Gain {
  amount: number;
  /** Gain as a share of cost: 0.2 = 20%. 0 when there is no cost to compare with. */
  pct: number;
}

/** Value now minus what was paid. 100 units bought at ₹80, now ₹100 → +₹2,000 (25%). */
export function holdingGain(h: Holding): Gain {
  const cost = h.units * h.avgCost;
  const amount = round2(holdingValue(h) - cost);
  return { amount, pct: cost > 0 ? amount / cost : 0 };
}

/**
 * What counts as investments. Futures margin is a deposit the broker holds for an open trade, not
 * something you own that grows, so it's left out of the total and shown on its own.
 */
export function investments<T extends Holding>(holdings: T[]): T[] {
  return holdings.filter((h) => h.kind !== "fno");
}

/** Money held as futures margin: 75 units × ₹3,000 = ₹2,25,000. */
export function futuresMargin(holdings: Holding[]): number {
  return holdings.reduce((a, h) => a + (h.kind === "fno" ? holdingValue(h) : 0), 0);
}

/** Gain on investments, futures margin left out. */
export function portfolioGain(all: Holding[]): Gain {
  const holdings = investments(all);
  const cost = holdings.reduce((a, h) => a + h.units * h.avgCost, 0);
  const amount = round2(holdings.reduce((a, h) => a + holdingValue(h), 0) - cost);
  return { amount, pct: cost > 0 ? amount / cost : 0 };
}

/** Each holding's share of the total, 0…1 (holdings worth ₹0 are left out). */
export function allocation(holdings: Holding[]): { id: string; share: number }[] {
  const total = holdings.reduce((a, h) => a + holdingValue(h), 0);
  if (total <= 0) return [];
  return holdings.filter((h) => holdingValue(h) > 0).map((h) => ({ id: h.id, share: holdingValue(h) / total }));
}

/**
 * Pledged units are still owned, so the portfolio total never changes when you pledge.
 * This only splits it: pledged, free to pledge, and what can't be pledged at all (gold ETFs).
 * Pass investments(). Whole rupees, so the parts always add up to the total shown.
 * Example: 2,000 units at ₹100, 1,200 pledged → ₹1,20,000 pledged, ₹80,000 free.
 */
export function pledgeSplit(holdings: Holding[], pledged: PledgedUnits): { pledged: number; free: number; ineligible: number } {
  const sum = (hs: Holding[]) => Math.round(hs.reduce((a, h) => a + holdingValue(h), 0));
  const locked = sum(collateral(holdings, pledged));
  const ineligible = sum(holdings.filter((h) => !isEligible(h)));
  return { pledged: locked, free: sum(holdings) - locked - ineligible, ineligible };
}
