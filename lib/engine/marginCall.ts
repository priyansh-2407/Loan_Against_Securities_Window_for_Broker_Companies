/**
 * Margin call (F6): everything the borrower needs to decide, in one pure function.
 *
 * In a margin call the loan is above the margin-call limit. Three choices, each with an
 * exact consequence:
 *  1. Repay: at least the shortfall ends the call; repaying to a 25% cushion makes it safe.
 *  2. Pledge more: unpledged eligible holdings add value × margin-call LTV of room.
 *     It either covers the shortfall or leaves a gap we show in ₹.
 *  3. Do nothing: after the cure window the lender sells in the user's order, only
 *     what's needed (planForcedSale), at today's prices.
 */
import { CONFIG, type Config } from "@/config/defaults";
import { callLimit } from "./eligibility";
import { pledgeMorePotential, repayToSafe } from "./loan";
import { round2 } from "./money";
import { marginCall } from "./risk";
import { planForcedSale, type SalePlan } from "./sellOrder";
import type { Holding } from "./types";

export interface MarginCallPlan {
  inCall: boolean;
  drawn: number;
  callLimit: number;
  /** Drawn − margin-call limit, rounded up to whole rupees (0 if not in a call). */
  shortfall: number;
  /** Smallest repayment that ends the call (= shortfall). */
  repayMin: number;
  /** Repayment that restores a safe 25% cushion (the recommended fix). */
  repaySafe: number;
  pledge: {
    ids: string[];
    /** Room added to the margin-call limit by pledging every unpledged eligible holding. */
    callAdds: number;
    covers: boolean;
    /** What would still be short after pledging everything available (0 if covered). */
    stillShort: number;
  };
  /** What the lender would sell at the deadline if nothing changes. */
  sale: SalePlan;
}

export function marginCallPlan(
  holdings: Holding[],
  pledgedIds: readonly string[],
  sellOrder: readonly string[],
  drawn: number,
  cfg: Config = CONFIG,
): MarginCallPlan {
  const call = callLimit(holdings, pledgedIds, cfg);
  const { inCall } = marginCall(drawn, call);
  const shortfall = inCall ? Math.ceil(round2(drawn - call)) : 0;
  const more = pledgeMorePotential(holdings, pledgedIds, cfg);
  const stillShort = Math.max(0, Math.ceil(round2(shortfall - more.callAdds)));
  return {
    inCall,
    drawn,
    callLimit: call,
    shortfall,
    repayMin: shortfall,
    repaySafe: Math.min(drawn, repayToSafe(drawn, call, cfg.band.green)),
    pledge: { ids: more.ids, callAdds: more.callAdds, covers: more.ids.length > 0 && stillShort === 0, stillShort },
    sale: planForcedSale(holdings, sellOrder, pledgedIds, drawn, cfg),
  };
}
