/**
 * What is actually pledged, counted in UNITS, not whole holdings.
 *
 * You can own 150 units of a fund and have 100 pledged: only those 100 back the loan, and the
 * other 50 are free to pledge later. `pledgedUnits` maps holding id → units pledged.
 *
 * collateral() turns "everything I own" into "what backs the loan". Every loan calculation
 * (limits, cushion, stress, forced sale, payouts) takes that result, so none of them can
 * count units that were never pledged.
 */
import { isEligible } from "./eligibility";
import type { Holding } from "./types";

export type PledgedUnits = Readonly<Record<string, number>>;

/** Funds go to 3 decimals. Rounding here hides floating-point dust such as 49.99999999. */
const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Each holding with only its pledged units (0 if none). Never more than is held. */
export function collateral<H extends Holding>(holdings: readonly H[], pledged: PledgedUnits): H[] {
  return holdings.map((h) => ({ ...h, units: Math.min(h.units, Math.max(0, pledged[h.id] ?? 0)) }));
}

/** Units held but not pledged. 150 held, 100 pledged → 50. */
export function freeUnits(h: Holding, pledged: PledgedUnits): number {
  return Math.max(0, round3(h.units - (pledged[h.id] ?? 0)));
}

/**
 * What "Pledge more" lists: eligible holdings with only their unpledged units. Fully pledged ones
 * drop out. Fund 150 held, 100 pledged → 50 units; liquid fund all pledged → not listed.
 */
export function freeHoldings<H extends Holding>(holdings: readonly H[], pledged: PledgedUnits): H[] {
  return holdings.map((h) => ({ ...h, units: freeUnits(h, pledged) })).filter((h) => isEligible(h));
}

/** Everything that could be pledged: all units of every eligible holding. */
export function pledgeAll(holdings: readonly Holding[], pledged: PledgedUnits = {}): PledgedUnits {
  const out: Record<string, number> = { ...pledged };
  for (const h of holdings) if (isEligible(h)) out[h.id] = h.units;
  return out;
}

/** After a forced sale, sold units leave both the portfolio and the pledge. Free units are untouched. */
export function removeSold<H extends Holding>(
  holdings: readonly H[],
  pledged: PledgedUnits,
  sold: readonly { holdingId?: string; units?: number }[],
): { holdings: H[]; pledgedUnits: Record<string, number> } {
  const out = new Map<string, number>();
  for (const s of sold) if (s.holdingId) out.set(s.holdingId, (out.get(s.holdingId) ?? 0) + (s.units ?? 0));
  const less = (id: string, n: number) => Math.max(0, round3(n - (out.get(id) ?? 0)));
  return {
    holdings: holdings.map((h) => (out.has(h.id) ? { ...h, units: less(h.id, h.units) } : h)),
    pledgedUnits: Object.fromEntries(Object.entries(pledged).map(([id, n]) => [id, less(id, n)])),
  };
}
