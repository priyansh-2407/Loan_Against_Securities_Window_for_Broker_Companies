/**
 * Loan safety: cushion, alert tiers, stress tests, margin calls, cure window.
 *
 * Cushion (buffer) = 1 − drawn ÷ MARGIN-CALL limit (Σ value × margin-call LTV).
 * Because that limit moves in proportion to prices, if ALL holdings fall by the
 * same %, the market can fall by exactly the cushion before a margin call.
 * Example: margin-call limit ₹1,00,000, drawn ₹82,000 → cushion 18% → "markets can fall 18%".
 * Drawing the full lending limit on equity funds (50%) against a 60% trigger leaves 1 − 50/60 = 16.7%.
 *
 * Pass the margin-call limit (callLimit) as `limit` to cushion().
 */
import { CONFIG, MARKET_SHARE, type Config } from "@/config/defaults";
import { addDays, daysBetween } from "./dates";
import { callLimit, eligibleAmount, eligibleLimit, holdingValue } from "./eligibility";
import type { AssetKind, Holding } from "./types";

export function cushion(drawn: number, limit: number): number {
  if (limit <= 0) return drawn > 0 ? -1 : 0; // no limit: any drawn amount is fully short
  return 1 - drawn / limit;
}

/** Withdraw-screen colour band (F4). Always shown with text, never colour alone. */
export type Band = "green" | "amber" | "red";
export function cushionBand(c: number, cfg: Config = CONFIG): Band {
  if (c >= cfg.band.green) return "green";
  if (c >= cfg.band.amber) return "amber";
  return "red";
}

/** Dashboard alert tier (F5/F6). */
export type AlertTier = "none" | "amber" | "red" | "margin_call";
/** `inCall`: a margin call that has started stays one until it's cured, even if the cushion turns positive. */
export function alertTier(c: number, cfg: Config = CONFIG, inCall = false): AlertTier {
  if (c < 0 || inCall) return "margin_call";
  if (c < cfg.alert.red) return "red";
  if (c < cfg.alert.amber) return "amber";
  return "none";
}

/** How far all markets can fall (uniformly) before a margin call. Never negative. */
export function maxSafeFall(drawn: number, limit: number): number {
  return Math.max(0, cushion(drawn, limit));
}

/**
 * Margin call: STARTS when the loan goes above the margin-call limit, and ENDS only when it is back
 * within the lending limit (today's value × lending LTV, what lenders call "drawing power").
 * So the shortfall is measured to the LENDING limit. Curing only to the trigger would leave the
 * loan right at the line, and the next small fall would start another call.
 * Example: ₹1L fund, ₹65,000 owed. Trigger ₹60,000 → in a call. Limit ₹50,000 → ₹15,000 short.
 * `active`: a call has already started, so it lasts until the loan is within the lending limit.
 */
export function marginCall(
  drawn: number,
  callLim: number,
  lendingLimit: number,
  active = false,
): { inCall: boolean; shortfall: number } {
  const inCall = drawn - (active ? lendingLimit : callLim) > 0.005;
  return { inCall, shortfall: inCall ? Math.max(0, drawn - lendingLimit) : 0 };
}

/** Falls are fractions (0.2 = 20%): one for everything, or one per holding id (missing = no fall). */
export type StressInput = { fall: number } | { falls: Readonly<Record<string, number>> };

export interface StressRow {
  id: string;
  valueBefore: number;
  valueAfter: number;
  eligibleBefore: number;
  eligibleAfter: number;
  pledged: boolean;
}

export interface StressResult {
  rows: StressRow[];
  holdingsAfter: Holding[];
  /** Withdrawable (lending) limit before and after the fall. */
  limitBefore: number;
  limitAfter: number;
  /** Margin-call limit before and after: the loan must stay under this. */
  callLimitBefore: number;
  callLimitAfter: number;
  cushionBefore: number;
  cushionAfter: number;
  shortfall: number;
  tierAfter: AlertTier;
}

/**
 * What a share-market move means for one type of holding.
 * Example, market −10%: equity fund −10%, REIT −6.5%, liquid fund 0%.
 */
export function marketMoveFor(kind: AssetKind, pct: number): number {
  return pct * MARKET_SHARE[kind];
}

/** The fall in each holding if the share market falls by `fall` (a fraction). Feed this to stress(). */
export function marketFalls(holdings: readonly Holding[], fall: number): Record<string, number> {
  return Object.fromEntries(holdings.map((h) => [h.id, marketMoveFor(h.kind, fall)]));
}

/**
 * Apply a % fall to all holdings, or a different fall to each, and recompute both limits, the cushion
 * (measured against the margin-call limit) and any shortfall.
 */
export function stress(
  holdings: Holding[],
  pledgedIds: readonly string[],
  drawn: number,
  input: StressInput,
  cfg: Config = CONFIG,
  /** A margin call is already running (see marginCall). */
  active = false,
): StressResult {
  const fallOf = (id: string) => Math.min(1, Math.max(0, "falls" in input ? (input.falls[id] ?? 0) : input.fall));
  const pledged = new Set(pledgedIds);
  const holdingsAfter = holdings.map((h) => {
    const fall = fallOf(h.id);
    return fall > 0 ? { ...h, price: h.price * (1 - fall) } : h;
  });
  const rows = holdings.map((h, i) => ({
    id: h.id,
    pledged: pledged.has(h.id),
    valueBefore: holdingValue(h),
    valueAfter: holdingValue(holdingsAfter[i]),
    eligibleBefore: eligibleAmount(h, cfg),
    eligibleAfter: eligibleAmount(holdingsAfter[i], cfg),
  }));
  const callBefore = callLimit(holdings, pledgedIds, cfg);
  const callAfter = callLimit(holdingsAfter, pledgedIds, cfg);
  const limitAfter = eligibleLimit(holdingsAfter, pledgedIds, cfg);
  const cushionAfter = cushion(drawn, callAfter);
  const call = marginCall(drawn, callAfter, limitAfter, active);
  return {
    rows,
    holdingsAfter,
    limitBefore: eligibleLimit(holdings, pledgedIds, cfg),
    limitAfter,
    callLimitBefore: callBefore,
    callLimitAfter: callAfter,
    cushionBefore: cushion(drawn, callBefore),
    cushionAfter,
    shortfall: call.shortfall,
    tierAfter: alertTier(cushionAfter, cfg, call.inCall),
  };
}

/**
 * Should a withdrawal ask "are you sure?" first: it leaves a red cushion, or less than these holdings
 * needed to survive the 2020 crash (`crashFall`, null if unknown).
 * Example: cushion 25% where 33% was needed → yes. Cushion 35% → no.
 */
export function needsRiskConfirm(c: number, crashFall: number | null, cfg: Config = CONFIG): boolean {
  return cushionBand(c, cfg) === "red" || (crashFall !== null && c < crashFall);
}

/** The lender may sell after the cure window: 7 days from the margin call. */
export function cureDeadline(startIso: string, cfg: Config = CONFIG): string {
  return addDays(startIso, cfg.cureDays);
}

/** Days left to fix a margin call (0 once the deadline is reached). */
export function cureDaysLeft(startIso: string, todayIso: string, cfg: Config = CONFIG): number {
  // Clamped to 0…cureDays so a bad clock can never show "8 days left".
  return Math.min(cfg.cureDays, Math.max(0, daysBetween(todayIso, cureDeadline(startIso, cfg))));
}
