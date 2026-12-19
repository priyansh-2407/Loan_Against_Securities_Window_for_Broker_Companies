/**
 * Loan safety: cushion, alert tiers, stress tests, margin calls, cure window.
 *
 * Cushion (buffer) = 1 − drawn ÷ MARGIN-CALL limit (Σ value × margin-call LTV).
 * Because that limit moves in proportion to prices, if ALL holdings fall by the
 * same %, the market can fall by exactly the cushion before a margin call.
 * Example: margin-call limit ₹1,00,000, drawn ₹82,000 → cushion 18% → "markets can fall 18%".
 * Drawing the full lending limit on equity funds (50%) against a 60% trigger leaves 1 − 50/60 = 16.7%.
 *
 * Pass the margin-call limit (callLimit) as `limit` to cushion() and marginCall().
 */
import { CONFIG, type Config } from "@/config/defaults";
import { addDays, daysBetween } from "./dates";
import { callLimit, eligibleAmount, eligibleLimit, holdingValue } from "./eligibility";
import type { Holding } from "./types";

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
export function alertTier(c: number, cfg: Config = CONFIG): AlertTier {
  if (c < 0) return "margin_call";
  if (c < cfg.alert.red) return "red";
  if (c < cfg.alert.amber) return "amber";
  return "none";
}

/** How far all markets can fall (uniformly) before a margin call. Never negative. */
export function maxSafeFall(drawn: number, limit: number): number {
  return Math.max(0, cushion(drawn, limit));
}

/** Margin call when drawn > margin-call limit. Shortfall = drawn − that limit (the minimum to cure). */
export function marginCall(drawn: number, limit: number): { inCall: boolean; shortfall: number } {
  const shortfall = Math.max(0, drawn - limit);
  return { inCall: shortfall > 0, shortfall };
}

export interface StressInput {
  /** Fall as a fraction, e.g. 0.2 for 20%. */
  fall: number;
  /** If set, only this holding falls; otherwise all holdings fall. */
  holdingId?: string;
}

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
 * Apply a % fall to all holdings or one holding, and recompute both limits, the cushion
 * (measured against the margin-call limit) and any shortfall.
 */
export function stress(
  holdings: Holding[],
  pledgedIds: readonly string[],
  drawn: number,
  input: StressInput,
  cfg: Config = CONFIG,
): StressResult {
  const fall = Math.min(1, Math.max(0, input.fall));
  const pledged = new Set(pledgedIds);
  const holdingsAfter = holdings.map((h) =>
    input.holdingId === undefined || input.holdingId === h.id ? { ...h, price: h.price * (1 - fall) } : h,
  );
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
  const cushionAfter = cushion(drawn, callAfter);
  return {
    rows,
    holdingsAfter,
    limitBefore: eligibleLimit(holdings, pledgedIds, cfg),
    limitAfter: eligibleLimit(holdingsAfter, pledgedIds, cfg),
    callLimitBefore: callBefore,
    callLimitAfter: callAfter,
    cushionBefore: cushion(drawn, callBefore),
    cushionAfter,
    shortfall: marginCall(drawn, callAfter).shortfall,
    tierAfter: alertTier(cushionAfter, cfg),
  };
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

/**
 * How far markets must fall (all pledged holdings together) for the cushion to drop to `target`.
 * After a fall f the limit is limit × (1 − f), so cushion = 1 − (1 − c) ÷ (1 − f). Solve for f.
 * Example: 40% cushion today → 25% after a 20% fall, 0% (margin call) after a 40% fall.
 */
export function fallToCushion(current: number, target: number): number {
  return Math.min(1, Math.max(0, 1 - (1 - current) / (1 - target)));
}
