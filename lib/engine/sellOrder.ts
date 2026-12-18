/**
 * Sell order and forced sale.
 *
 * If a margin call isn't fixed within the cure window, the lender sells pledged
 * holdings in the user's chosen order, and only as much as needed.
 *
 * The maths (why you must sell MORE than the shortfall):
 *   The shortfall is measured against the MARGIN-CALL limit (Σ value × margin-call LTV).
 *   Selling x units at price p repays the loan by x·p,
 *   but it also removes that collateral, so the margin-call limit falls by x·p·callLTV.
 *   The gap closes by x·p·(1 − callLTV) per sale. So to close a shortfall S:
 *       x = S ÷ (p × (1 − callLTV))
 *   Example: shortfall ₹20,000 on an equity fund (margin call at 60%) at ₹100/unit
 *       x = 20,000 ÷ (100 × 0.4) = 500 units → ₹50,000 sold.
 *   A liquid fund (margin call at 85%) needs 20,000 ÷ (100 × 0.15) ≈ 1,333.334 units → ₹1,33,333 sold.
 */
import { CONFIG, type Config } from "@/config/defaults";
import { callLimit, callLtvFor, eligibleAmount, isEligible, ltvFor } from "./eligibility";
import type { AssetKind, Holding } from "./types";

/** Shares, ETFs, REIT and InvIT units sell in whole units; mutual funds to 3 decimals. */
const WHOLE_UNIT_KINDS: ReadonlySet<AssetKind> = new Set(["share", "etf", "reit", "invit"]);

function roundUpUnits(kind: AssetKind, units: number): number {
  if (WHOLE_UNIT_KINDS.has(kind)) return Math.ceil(units - 1e-9);
  return Math.ceil(units * 1000 - 1e-6) / 1000;
}

export interface Sale {
  holdingId: string;
  units: number;
  price: number;
  proceeds: number;
}

export interface SalePlan {
  sales: Sale[];
  totalProceeds: number;
  /** Shortfall still left after selling everything pledged (0 if fully covered). */
  uncovered: number;
  loanAfter: number;
  /** Margin-call limit after the sale (the loan is at or under it if fully covered). */
  callLimitAfter: number;
  holdingsAfter: Holding[];
}

/**
 * Plan the forced sale: walk the sell order, sell just enough of each holding
 * to close the shortfall, spill to the next holding if one runs out.
 */
export function planForcedSale(
  holdings: Holding[],
  sellOrder: readonly string[],
  pledgedIds: readonly string[],
  drawn: number,
  cfg: Config = CONFIG,
): SalePlan {
  let current = holdings.map((h) => ({ ...h }));
  let loan = drawn;
  const sales: Sale[] = [];
  const pledged = new Set(pledgedIds);
  const shortfallNow = () => loan - callLimit(current, pledgedIds, cfg);

  for (const id of sellOrder) {
    if (!pledged.has(id)) continue;
    // A few passes per holding absorb rounding (whole shares, 3-decimal fund units).
    for (let pass = 0; pass < 5 && shortfallNow() > 0.005; pass++) {
      const h = current.find((x) => x.id === id);
      if (!h || !isEligible(h, cfg)) break;
      const ltv = callLtvFor(h.kind, cfg);
      const needed = roundUpUnits(h.kind, shortfallNow() / (h.price * (1 - ltv)));
      const units = Math.min(needed, h.units);
      const proceeds = Math.min(units * h.price, loan);
      loan -= proceeds;
      current = current.map((x) => (x.id === id ? { ...x, units: x.units - units } : x));
      const existing = sales.find((s) => s.holdingId === id);
      if (existing) {
        existing.units += units;
        existing.proceeds += proceeds;
      } else {
        sales.push({ holdingId: id, units, price: h.price, proceeds });
      }
      if (units === h.units) break; // holding used up: move to the next one
    }
  }

  const callAfter = callLimit(current, pledgedIds, cfg);
  return {
    sales,
    totalProceeds: sales.reduce((a, s) => a + s.proceeds, 0),
    uncovered: Math.max(0, loan - callAfter),
    loanAfter: loan,
    callLimitAfter: callAfter,
    holdingsAfter: current,
  };
}

/** How much of this holding must be sold to cover a shortfall of `amount` (₹10,000 by default). */
export function costToCover(h: Holding, amount = 10_000, cfg: Config = CONFIG): number {
  const ltv = callLtvFor(h.kind, cfg);
  return ltv > 0 ? amount / (1 - ltv) : Infinity;
}

/**
 * Default sell order (CLAUDE.md F3): least volatile first.
 * Liquid → debt → index funds → other equity funds → ETFs → shares → REIT/InvIT.
 * Only pledged, eligible holdings are included.
 */
export function defaultSellOrder(
  holdings: Holding[],
  pledgedIds: readonly string[],
  cfg: Config = CONFIG,
): string[] {
  const rank = (h: Holding): number => {
    switch (h.kind) {
      case "liquid_mf":
        return 0;
      case "debt_mf":
        return 1;
      case "equity_mf":
        return h.isIndexFund ? 2 : 3;
      case "etf":
        return 4;
      case "share":
        return 5;
      default:
        return 6;
    }
  };
  const pledged = new Set(pledgedIds);
  return holdings
    .filter((h) => pledged.has(h.id) && isEligible(h, cfg))
    .map((h, i) => ({ h, i }))
    .sort((a, b) => rank(a.h) - rank(b.h) || a.i - b.i)
    .map(({ h }) => h.id);
}

/**
 * Suggest holdings to keep UNPLEDGED as a reserve (F3).
 * If markets fall, pledging the reserve fixes a shortfall without paying cash.
 * Highest-LTV holdings make the best reserve: each ₹ pledged later adds the most limit.
 * Picks holdings until the reserve could add at least `target` (15%) of the total limit,
 * skips any holding that would push the reserve past `cap` (40%) so we never sit on most of
 * the portfolio, and always leaves at least one holding to pledge.
 * If no reserve can reach the target, suggests none: a token reserve wouldn't fix a real shortfall.
 */
export function suggestReserve(holdings: Holding[], target = 0.15, cfg: Config = CONFIG, cap = 0.4): string[] {
  const eligible = holdings.filter((h) => isEligible(h, cfg));
  if (eligible.length < 2) return [];
  const total = eligible.reduce((a, h) => a + eligibleAmount(h, cfg), 0);
  const ranked = [...eligible].sort(
    (a, b) => ltvFor(b.kind, cfg) - ltvFor(a.kind, cfg) || eligibleAmount(a, cfg) - eligibleAmount(b, cfg),
  );
  const reserve: string[] = [];
  let reserved = 0;
  for (const h of ranked) {
    if (reserved >= total * target || reserve.length === eligible.length - 1) break;
    const adds = eligibleAmount(h, cfg);
    if (reserved + adds > total * cap) continue;
    reserve.push(h.id);
    reserved += adds;
  }
  return reserved >= total * target ? reserve : [];
}
