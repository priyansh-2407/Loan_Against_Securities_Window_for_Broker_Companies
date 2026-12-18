/**
 * Demo assumptions for the prototype, all in one place (CLAUDE.md §7).
 * Every number here is shown to the user in the "How this works" sheet.
 * These are NOT real lender terms: the lender in this prototype is simulated.
 */
import type { AssetKind } from "@/lib/engine/types";

export const LTV: Record<AssetKind, number> = {
  equity_mf: 0.5, // RBI ceiling for non-debt MF units is 75%; lenders set lower
  debt_mf: 0.8, // RBI ceiling 85%
  liquid_mf: 0.8,
  share: 0.5, // Group-1 listed shares; RBI ceiling 60%
  etf: 0.5, // equity ETFs treated like equity
  reit: 0.4, // conservative: thinner trading, rate-sensitive
  invit: 0.4,
  fno: 0, // never eligible: we don't lend against or for F&O
  commodity_etf: 0, // gold/silver/commodity ETFs not eligible
};

export const CONFIG = {
  ltv: LTV,
  /** Per-individual cap on the eligible limit (₹1 crore). */
  maxLimit: 1_00_00_000,
  /** Annual interest rate, simple daily accrual. */
  annualRate: 0.105,
  /** One-time processing fee in ₹. */
  processingFee: 999,
  /** Withdraw-screen cushion bar colours (F4). */
  band: { green: 0.25, amber: 0.1 },
  /** Dashboard alert tiers (F5). */
  alert: { amber: 0.15, red: 0.05 },
  /** Days to fix a margin call before the lender sells. */
  cureDays: 7,
  /** Equity MF exit load: 1% if redeemed within 365 days (typical, varies per fund). */
  exitLoad: { pct: 0.01, days: 365 },
  /**
   * Capital-gains tax ESTIMATES (configurable, never advice).
   * Equity: short term < 12 months at 20%, long term 12.5% above ₹1.25L exemption.
   * Debt / liquid funds: taxed at slab; we assume 30% as a placeholder.
   */
  tax: {
    equityStcg: 0.2,
    equityLtcg: 0.125,
    equityLtcgExemption: 1_25_000,
    equityLongTermDays: 365,
    debtSlab: 0.3,
  },
  /** Growth assumption for "what you give up by selling", per year, by kind. */
  expectedReturn: {
    equity_mf: 0.12,
    debt_mf: 0.07,
    liquid_mf: 0.065,
    share: 0.12,
    etf: 0.12,
    reit: 0.09,
    invit: 0.09,
    fno: 0,
    commodity_etf: 0,
  } satisfies Record<AssetKind, number>,
  /** With "reduce loan" payouts, credit older than this goes to principal. */
  creditToPrincipalAfterMonths: 3,
  /** Demo OTP shown on screen. Not a real OTP. */
  demoOtp: "123456",
} as const;

export type Config = typeof CONFIG;
