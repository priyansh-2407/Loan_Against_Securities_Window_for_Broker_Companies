/**
 * Redeem vs borrow: what does it cost to raise the same amount each way?
 *
 *   Redeem cost = exit load (if inside the lock period)
 *               + capital-gains tax ESTIMATE
 *               + growth you give up over the period (an assumption, not a promise)
 *   Borrow cost = interest over the period + processing fee
 *
 * We report two things so the verdict is honest and never pushes borrowing:
 *  - a break-even counting only CERTAIN costs (exit load + tax vs interest + fee). Redeem cost
 *    is fixed and borrow cost only grows, so "cheaper if repaid within N months" is well defined;
 *  - the gap at the user's chosen duration, also counting expected growth (uncertain).
 *    No break-even here: with the fee paid up front and growth compounding, borrowing can be
 *    dearer early and cheaper later, so a single "within N months" would be wrong.
 * This is an estimate for the user's own numbers, not investment advice.
 */
import { CONFIG, type Config } from "@/config/defaults";
import { daysBetween } from "./dates";
import { round2 } from "./money";
import type { AssetKind, Holding } from "./types";

const EQUITY_LIKE: ReadonlySet<AssetKind> = new Set(["equity_mf", "share", "etf", "reit", "invit"]);
const HORIZON_MONTHS = 60;

export interface RvbInput {
  amount: number;
  months: number;
  holding: Holding;
  today: string;
  /** True if the one-time processing fee was already paid for this loan. */
  feeAlreadyPaid?: boolean;
  /** Override the expected yearly growth for this holding. */
  expectedReturn?: number;
}

export interface RvbResult {
  redeem: { exitLoad: number; tax: number; growthForgone: number; certain: number; total: number };
  borrow: { interest: number; fee: number; total: number };
  /** Borrowing is cheaper than redeeming if repaid within this many months (certain costs only). 0 = never. */
  breakevenCertainMonths: number;
  /** True if the certain break-even reaches the 5-year horizon (we don't extrapolate further). */
  certainBeyondHorizon: boolean;
  /** At the chosen duration, counting expected growth: redeem total − borrow total (> 0 = borrowing costs less). */
  withGrowthGap: number;
  cheaper: "borrow" | "redeem";
}

/**
 * Cost of selling `amount` worth of a holding today: exit load (if inside the lock period)
 * plus a capital-gains tax ESTIMATE. Used by redeem-vs-borrow and by the sell-order hints.
 */
export function redeemCosts(
  h: Holding,
  amount: number,
  today: string,
  cfg: Config = CONFIG,
): { exitLoad: number; tax: number } {
  const heldDays = daysBetween(h.buyDate, today);
  const exitLoad = h.kind === "equity_mf" && heldDays < cfg.exitLoad.days ? amount * cfg.exitLoad.pct : 0;
  const gainShare = h.price > 0 ? Math.max(0, 1 - h.avgCost / h.price) : 0;
  const gains = amount * gainShare;
  let tax: number;
  if (EQUITY_LIKE.has(h.kind)) {
    tax =
      heldDays < cfg.tax.equityLongTermDays
        ? gains * cfg.tax.equityStcg
        : Math.max(0, gains - cfg.tax.equityLtcgExemption) * cfg.tax.equityLtcg;
  } else {
    tax = gains * cfg.tax.debtSlab;
  }
  return { exitLoad: round2(exitLoad), tax: round2(tax) };
}

/**
 * Why the tax estimate is ₹0, so the screen can say so instead of leaving it out. Null if there is tax.
 * Held over a year, gains up to ₹1.25 lakh a year are exempt: ₹2,05,704 worth bought for ₹1,70,520
 * is a ₹35,184 gain → "exemption".
 */
export function zeroTaxReason(h: Holding, amount: number, today: string, cfg: Config = CONFIG): "no_gain" | "exemption" | null {
  if (h.price <= h.avgCost) return "no_gain";
  return redeemCosts(h, amount, today, cfg).tax > 0 ? null : "exemption";
}

function growth(amount: number, yearly: number, months: number): number {
  return amount * (Math.pow(1 + yearly, months / 12) - 1);
}

function borrowCost(amount: number, months: number, fee: number, cfg: Config): number {
  return (amount * cfg.annualRate * months) / 12 + fee;
}

/** Largest whole month m ≤ 60 where borrowing is no dearer than redeeming. */
function breakeven(cost: (m: number) => { borrow: number; redeem: number }): { months: number; beyond: boolean } {
  let last = 0;
  for (let m = 1; m <= HORIZON_MONTHS; m++) {
    const c = cost(m);
    if (c.borrow <= c.redeem) last = m;
    else break;
  }
  return { months: last, beyond: last === HORIZON_MONTHS };
}

export function redeemVsBorrow(input: RvbInput, cfg: Config = CONFIG): RvbResult {
  const { amount, months, holding } = input;
  const yearly = input.expectedReturn ?? cfg.expectedReturn[holding.kind];
  const fee = input.feeAlreadyPaid ? 0 : cfg.processingFee;
  const { exitLoad, tax } = redeemCosts(holding, amount, input.today, cfg);
  const certain = exitLoad + tax;
  const growthForgone = growth(amount, yearly, months);
  const interest = (amount * cfg.annualRate * months) / 12;

  const be1 = breakeven((m) => ({ borrow: borrowCost(amount, m, fee, cfg), redeem: certain }));

  const redeemTotal = certain + growthForgone;
  const borrowTotal = interest + fee;
  return {
    redeem: {
      exitLoad: round2(exitLoad),
      tax: round2(tax),
      growthForgone: round2(growthForgone),
      certain: round2(certain),
      total: round2(redeemTotal),
    },
    borrow: { interest: round2(interest), fee, total: round2(borrowTotal) },
    breakevenCertainMonths: be1.months,
    certainBeyondHorizon: be1.beyond,
    withGrowthGap: round2(redeemTotal - borrowTotal),
    cheaper: borrowTotal <= redeemTotal ? "borrow" : "redeem",
  };
}
