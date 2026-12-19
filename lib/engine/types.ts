/** Shared types for the calculation engine. Pure data, no UI. */

export type AssetKind =
  | "equity_mf"
  | "debt_mf"
  | "liquid_mf"
  | "share"
  | "etf"
  | "reit"
  | "invit"
  | "fno"
  | "commodity_etf";

export interface Holding {
  id: string;
  name: string;
  nameHi?: string;
  kind: AssetKind;
  /** Units held. Mutual funds can be fractional; shares/REIT units are whole. */
  units: number;
  /** Latest price (NAV for mutual funds), in ₹. */
  price: number;
  /** Average buy price, in ₹ (for gains/tax estimates). */
  avgCost: number;
  /** ISO date of purchase (for exit load and short/long term). */
  buyDate: string;
  /** Index funds sort ahead of other equity funds in the default sell order. */
  isIndexFund?: boolean;
  /** REITs/InvITs: payout per unit each quarter, in ₹ (demo assumption). */
  payoutPerUnit?: number;
}

export type PayoutMode = "off" | "interest" | "interest_and_principal";

export interface CreditBucket {
  amount: number;
  /** ISO date the payout arrived. */
  date: string;
}
