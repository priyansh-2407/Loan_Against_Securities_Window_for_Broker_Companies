/**
 * Withdraw helpers.
 * Research: 47% would take more than they need when shown a bigger limit (Q7),
 * so quick-pick chips never include the full available amount.
 */

const CHIP_STEPS = [
  10_000, 25_000, 50_000, 1_00_000, 2_00_000, 5_00_000, 10_00_000, 25_00_000, 50_00_000,
];

/** Up to 3 round amounts, each at most 85% of what's available, so no chip is "the full limit". */
export function quickPicks(available: number): number[] {
  return CHIP_STEPS.filter((v) => v <= available * 0.85).slice(-3);
}

export type WithdrawError = "zero" | "over_available" | null;

export function validateWithdraw(amount: number, available: number): WithdrawError {
  if (!(amount > 0)) return "zero";
  if (amount > available) return "over_available";
  return null;
}
