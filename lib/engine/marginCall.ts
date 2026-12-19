/**
 * Margin call (F6): everything the borrower needs to decide, in one pure function.
 *
 * A margin call starts above the margin-call limit and ends when the loan is back within the
 * LENDING limit (see marginCall in risk.ts). Three choices, each with an exact consequence:
 *  1. Repay: at least the shortfall ends the call; repaying to the safe level (40%) makes it safer still.
 *  2. Pledge more: new holdings or extra units add value × lending LTV to the limit.
 *     It either covers the shortfall or leaves a gap we show in ₹.
 *  3. Do nothing: after the cure window the lender sells in the user's order, only
 *     what's needed (planForcedSale), at today's prices.
 */
import { CONFIG, type Config } from "@/config/defaults";
import { collateral, type PledgedUnits } from "./collateral";
import { callLimit, eligibleLimit } from "./eligibility";
import { pledgeMorePotential, repayToSafe } from "./loan";
import { round2 } from "./money";
import { marginCall } from "./risk";
import { planForcedSale, type SalePlan } from "./sellOrder";
import type { Holding } from "./types";

export interface MarginCallPlan {
  inCall: boolean;
  drawn: number;
  /** The call started because the loan went above this. */
  callLimit: number;
  /** Today's lending limit: the call ends when the loan is back within it. */
  limit: number;
  /** Drawn − lending limit, rounded up to whole rupees (0 if not in a call). Repaying it ends the call. */
  shortfall: number;
  /** Repayment that gets back to the safe level (green) (the recommended fix). */
  repaySafe: number;
  pledge: {
    /** Holdings with units still free to pledge. */
    ids: string[];
    /** What pledging all of it adds to the limit. */
    adds: number;
    covers: boolean;
    /** What would still be short after pledging everything available (0 if covered). */
    stillShort: number;
  };
  /** What the lender would sell at the deadline if nothing changes. */
  sale: SalePlan;
}

/** `active`: the margin call has already started (the store keeps its start date). */
export function marginCallPlan(
  holdings: Holding[],
  pledged: PledgedUnits,
  sellOrder: readonly string[],
  drawn: number,
  active = false,
  cfg: Config = CONFIG,
): MarginCallPlan {
  const backing = collateral(holdings, pledged);
  const ids = Object.keys(pledged);
  const call = callLimit(backing, ids, cfg);
  const limit = eligibleLimit(backing, ids, cfg);
  const m = marginCall(drawn, call, limit, active);
  const shortfall = Math.ceil(round2(m.shortfall));
  const more = pledgeMorePotential(holdings, pledged, cfg);
  const stillShort = Math.max(0, Math.ceil(round2(m.shortfall - more.adds)));
  return {
    inCall: m.inCall,
    drawn,
    callLimit: call,
    limit,
    shortfall,
    repaySafe: Math.min(drawn, Math.max(shortfall, repayToSafe(drawn, call, cfg.band.green))),
    pledge: { ids: more.ids, adds: more.adds, covers: more.ids.length > 0 && stillShort === 0, stillShort },
    sale: planForcedSale(backing, sellOrder, ids, drawn, cfg, active),
  };
}
