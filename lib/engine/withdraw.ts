/**
 * Withdraw helpers.
 * Research: 47% would take more than they need when shown a bigger limit (Q7),
 * so quick-pick chips never include the full available amount.
 */

import { CONFIG, type Config } from "@/config/defaults";

const CHIP_STEPS = [
  10_000, 25_000, 50_000, 1_00_000, 2_00_000, 5_00_000, 10_00_000, 25_00_000, 50_00_000,
];

/**
 * Up to 3 round amounts, each at most 85% of what's available, so no chip is "the full limit".
 * Pass `safeMax` (see safeWithdrawMax) so no chip lands in the amber/red band either:
 * a one-tap shortcut should never take you somewhere we'd then warn you about.
 */
export function quickPicks(available: number, safeMax = Infinity): number[] {
  const cap = Math.min(available * 0.85, safeMax);
  return CHIP_STEPS.filter((v) => v <= cap).slice(-3);
}

export type WithdrawError = "zero" | "below_min" | "over_available" | null;

export function validateWithdraw(amount: number, available: number, cfg: Config = CONFIG): WithdrawError {
  if (!(amount > 0)) return "zero";
  if (amount > available) return "over_available";
  if (amount < cfg.minWithdraw) return "below_min";
  return null;
}

/** Can anything be withdrawn at all? Less than the minimum left counts as "limit used up". */
export function canWithdraw(available: number, cfg: Config = CONFIG): boolean {
  return available >= cfg.minWithdraw;
}

/**
 * Largest withdrawal that still leaves the "safe" cushion (25% by default), measured against
 * the MARGIN-CALL limit. Shown only when the user has typed more than this, as the one-tap fix.
 * Example: margin-call limit ₹2,00,000, already drawn ₹50,000 → ₹2,00,000 × 75% − ₹50,000 = ₹1,00,000.
 * Callers also cap it at what's available to withdraw.
 */
export function safeWithdrawMax(drawn: number, callLimit: number, cfg: Config = CONFIG): number {
  return Math.max(0, Math.floor(callLimit * (1 - cfg.band.green) - drawn));
}
