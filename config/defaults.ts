/**
 * Demo assumptions for the prototype, all in one place (CLAUDE.md §7).
 * Every number here is shown to the user in the "How this works" sheet.
 * These are NOT real lender terms: the lender in this prototype is simulated.
 */
import type { AssetKind } from "@/lib/engine/types";

/**
 * Lending LTV: how much we lend for every ₹100 pledged (the withdrawable limit).
 * Margin-call LTV (CALL_LTV): when the loan goes above this share of the value, a margin call fires.
 * The gap between the two is the lender's buffer. RBI_CAP is the regulatory maximum for banks
 * (amended Commercial Banks (Credit Facilities) Directions, from 1 July 2026; verify on rbi.org.in).
 */
export const LTV: Record<AssetKind, number> = {
  equity_mf: 0.5,
  debt_mf: 0.8,
  liquid_mf: 0.8,
  share: 0.5, // Group-1 listed shares
  etf: 0.5, // equity ETFs treated like equity
  reit: 0.5,
  invit: 0.5,
  fno: 0, // never eligible: we don't lend against or for F&O
  commodity_etf: 0, // gold/silver/commodity ETFs not eligible (RBI bars lending against them)
};

export const CALL_LTV: Record<AssetKind, number> = {
  equity_mf: 0.6,
  debt_mf: 0.85,
  liquid_mf: 0.85,
  // DEMO ASSUMPTION, deliberately ABOVE RBI's 60% cap for banks (50% for NBFCs). Labelled in the UI.
  share: 0.625,
  etf: 0.6,
  reit: 0.6,
  invit: 0.6,
  fno: 0,
  commodity_etf: 0,
};

export const RBI_CAP: Record<AssetKind, number> = {
  equity_mf: 0.75,
  debt_mf: 0.85,
  liquid_mf: 0.85,
  share: 0.6,
  etf: 0.75,
  reit: 0.75,
  invit: 0.75,
  fno: 0,
  commodity_etf: 0,
};

/**
 * How much of a share-market move each type follows (demo assumption). 1 = all of it.
 * REITs: in Jan-Apr 2020 the Embassy REIT fell about 65% as much as our Nifty fund (25% vs 38%).
 * Liquid and debt funds hold bonds and deposits, so a share-market fall barely touches them.
 */
export const MARKET_SHARE: Record<AssetKind, number> = {
  equity_mf: 1,
  share: 1,
  etf: 1,
  reit: 0.65,
  invit: 0.65,
  debt_mf: 0,
  liquid_mf: 0,
  fno: 0, // held as a margin deposit, which doesn't move with prices
  commodity_etf: 0,
};

/** Below this cushion the loan is red and we alert. */
const RED_BELOW = 0.15;

export const CONFIG = {
  ltv: LTV,
  callLtv: CALL_LTV,
  rbiCap: RBI_CAP,
  /** Per-individual cap on the eligible limit (₹1 crore). */
  maxLimit: 1_00_00_000,
  /** Annual interest rate, simple daily accrual. */
  annualRate: 0.105,
  /**
   * Loan term in months, from the day the limit is approved (demo assumption; 12 is common).
   * Interest is paid monthly; the amount borrowed is due at the end of the term unless renewed.
   */
  termMonths: 12,
  /** One-time processing fee in ₹. */
  processingFee: 999,
  /** Smallest withdrawal (demo assumption; real lenders set their own minimum). */
  minWithdraw: 1_000,
  /**
   * Safety bands, used everywhere a cushion has a colour, label or alert. Calibrated on our own 2020
   * crash replay: green from 40%, the level that survives it for a normal mix (the demo mix needed 33%,
   * the index fund alone 38%). A mix that fell further needs more: see safeLevel() in lib/data/crash.ts.
   * Amber 15–40%, red below 15%.
   */
  band: { green: 0.4, amber: RED_BELOW },
  /** Alerts start where the red band does. `amber` is the borrower's own earlier level (Settings). */
  alert: { amber: RED_BELOW as number, red: RED_BELOW },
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
  /** REIT/InvIT payouts arrive quarterly on this day (demo assumption; real dates vary). */
  payout: { months: [2, 5, 8, 11], day: 15 },
  /** Demo OTP shown on screen. Not a real OTP. */
  demoOtp: "123456",
} as const;

/** The early-warning level is a user setting and the green level depends on the holdings, so both are plain numbers. */
export type Config = Omit<typeof CONFIG, "alert" | "band"> & {
  readonly alert: { readonly amber: number; readonly red: number };
  readonly band: { readonly green: number; readonly amber: number };
};

/** Choices for "warn me below" (Settings). The default is the lowest: you can ask for earlier warnings, never later. */
export const WARN_LEVELS = [0.15, 0.2, 0.25] as const;
