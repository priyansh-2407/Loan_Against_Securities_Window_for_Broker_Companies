/** Portfolio overview for the home screen: total value, gain since purchase, and the split. */
import { collateral, type PledgedUnits } from "./collateral";
import { holdingValue } from "./eligibility";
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

export function portfolioGain(holdings: Holding[]): Gain {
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
 * This only splits it. Whole rupees, so the two parts always add up to the total shown.
 * Example: 2,000 units at ₹100, 1,200 pledged → ₹1,20,000 pledged, ₹80,000 free.
 */
export function pledgeSplit(holdings: Holding[], pledged: PledgedUnits): { pledged: number; free: number } {
  const sum = (hs: Holding[]) => Math.round(hs.reduce((a, h) => a + holdingValue(h), 0));
  const locked = sum(collateral(holdings, pledged));
  return { pledged: locked, free: sum(holdings) - locked };
}
