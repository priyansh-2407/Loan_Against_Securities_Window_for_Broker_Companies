import { describe, expect, it } from "vitest";
import { mk } from "./fixtures";
import {
  balanceHistory,
  debitDatesBetween,
  interestDue,
  loanToValue,
  nextDebitDate,
  pledgeMorePotential,
  repayToSafe,
} from "./loan";

const ledger = [
  { date: "2027-01-10", type: "pledge", amount: 200000 },
  { date: "2027-01-10", type: "withdraw", amount: 100000 },
  { date: "2027-01-10", type: "fee", amount: 999 },
  { date: "2027-01-20", type: "withdraw", amount: 50000 },
  { date: "2027-02-05", type: "repay", amount: 30000 },
];

describe("balanceHistory: what's owed over time", () => {
  it("ignores pledge and fee entries; withdrawals add, repayments reduce", () =>
    expect(balanceHistory(ledger)).toEqual([
      { date: "2027-01-10", drawn: 100000 },
      { date: "2027-01-20", drawn: 150000 },
      { date: "2027-02-05", drawn: 120000 },
    ]));
  it("same-day entries merge into one point", () =>
    expect(
      balanceHistory([
        { date: "2027-01-10", type: "withdraw", amount: 100000 },
        { date: "2027-01-10", type: "repay", amount: 40000 },
      ]),
    ).toEqual([{ date: "2027-01-10", drawn: 60000 }]));
  it("never goes below zero", () =>
    expect(balanceHistory([{ date: "2027-01-10", type: "repay", amount: 5 }])).toEqual([{ date: "2027-01-10", drawn: 0 }]));
});

describe("monthly debit dates (1st of each month)", () => {
  it("next debit after 19 Dec 2026 → 1 Jan 2027 (year rolls over)", () => expect(nextDebitDate("2026-12-19")).toBe("2027-01-01"));
  it("next debit after 1 Mar → 1 Apr (the 1st itself is already debited)", () =>
    expect(nextDebitDate("2027-03-01")).toBe("2027-04-01"));
  it("10 Jan → 15 Mar crosses 1 Feb and 1 Mar", () =>
    expect(debitDatesBetween("2027-01-10", "2027-03-15")).toEqual(["2027-02-01", "2027-03-01"]));
  it("no debit inside the same month", () => expect(debitDatesBetween("2027-01-10", "2027-01-31")).toEqual([]));
});

describe("interestDue: debited on the 1st for the days since the last debit", () => {
  it("1 Feb: ₹1L for 10 days + ₹1.5L for 12 days = 287.67 + 517.81 = ₹805.48", () =>
    expect(interestDue(ledger, "2027-01-10", "2027-02-01")).toBeCloseTo(805.48, 2));
  it("1 Mar: ₹1.5L for 4 days + ₹1.2L for 24 days = 172.60 + 828.49 = ₹1,001.10", () =>
    expect(interestDue(ledger, "2027-02-01", "2027-03-01")).toBeCloseTo(1001.1, 1));
});

describe("repayToSafe: smallest repayment back to a 40% cushion", () => {
  it("limit ₹2L, drawn ₹1.8L → repay ₹60,000", () => expect(repayToSafe(180000, 200000)).toBe(60000));
  it("already safe → 0", () => expect(repayToSafe(100000, 200000)).toBe(0));
  it("in a margin call (drawn ₹2.2L > limit ₹2L) → ₹1,00,000", () => expect(repayToSafe(220000, 200000)).toBe(100000));
  it("rounds up to whole rupees so the target is actually reached: 1,00,000 − 99,999.60 → ₹1", () =>
    expect(repayToSafe(100000, 166666)).toBe(1));
});

describe("pledgeMorePotential", () => {
  const eq = mk("eq", "equity_mf", 1000, 100); // ₹1L → ₹50k
  const liq = mk("liq", "liquid_mf", 100, 500); // ₹50k → ₹40k
  const fno = mk("fno", "fno", 1, 0);
  it("adds the unpledged liquid fund: ₹40,000 (80% of ₹50k); F&O never counts", () =>
    expect(pledgeMorePotential([eq, liq, fno], { eq: 1000 })).toEqual({ ids: ["liq"], adds: 40000 }));
  it("everything pledged → nothing to add", () =>
    expect(pledgeMorePotential([eq, liq], { eq: 1000, liq: 100 })).toEqual({ ids: [], adds: 0 }));
  it("extra units of a holding that's already pledged: 1,000 held, 600 pledged → 400 × ₹100 × 50% = ₹20,000", () =>
    expect(pledgeMorePotential([eq], { eq: 600 })).toEqual({ ids: ["eq"], adds: 20000 }));
});

describe("loanToValue", () => {
  it("₹1.5L owed on ₹4L pledged → 37.5%", () => expect(loanToValue(150000, 400000)).toBe(0.375));
  it("nothing pledged → 0, no divide by zero", () => expect(loanToValue(1000, 0)).toBe(0));
});
