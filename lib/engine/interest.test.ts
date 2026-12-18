import { describe, expect, it } from "vitest";
import {
  accrue,
  applyMonthlyDebit,
  closureRefund,
  creditCoverMonths,
  creditToPrincipal,
  dailyInterest,
  monthlyInterest,
  sweepPayout,
} from "./interest";
import { canWithdraw, quickPicks, safeWithdrawMax, validateWithdraw } from "./withdraw";

describe("interest: drawn × 10.5% ÷ 365 per day", () => {
  it("₹1,00,000 → ₹28.77 a day", () => expect(dailyInterest(100000)).toBeCloseTo(28.77, 2));

  it("₹1,00,000 for 30 days → ₹863.01", () =>
    expect(accrue([{ date: "2027-01-01", drawn: 100000 }], "2027-01-01", "2027-01-31")).toBe(863.01));

  it("piecewise: ₹1L for 10 days then ₹1.5L for 20 days → 287.67 + 863.01 = ₹1,150.68", () =>
    expect(
      accrue(
        [
          { date: "2027-01-01", drawn: 100000 },
          { date: "2027-01-11", drawn: 150000 },
        ],
        "2027-01-01",
        "2027-01-31",
      ),
    ).toBe(1150.68));

  it("a balance set before the period carries into it", () =>
    expect(accrue([{ date: "2026-12-01", drawn: 100000 }], "2027-01-01", "2027-01-31")).toBe(863.01));

  it("interest is on what's drawn, not the limit: nothing drawn → ₹0", () =>
    expect(accrue([{ date: "2027-01-01", drawn: 0 }], "2027-01-01", "2027-01-31")).toBe(0));

  it("monthly estimate: ₹1L × 10.5% ÷ 12 = ₹875", () => expect(monthlyInterest(100000)).toBeCloseTo(875));
});

describe("monthly debit uses payout credit first, then bank", () => {
  it("credit ₹1,800, due ₹875 → ₹875 from credit, ₹925 left", () =>
    expect(applyMonthlyDebit(875, [{ amount: 1800, date: "2027-01-01" }])).toEqual({
      fromCredit: 875,
      fromBank: 0,
      credit: [{ amount: 925, date: "2027-01-01" }],
    }));

  it("credit ₹500, due ₹875 → ₹500 from credit + ₹375 from bank", () =>
    expect(applyMonthlyDebit(875, [{ amount: 500, date: "2027-01-01" }])).toEqual({
      fromCredit: 500,
      fromBank: 375,
      credit: [],
    }));

  it("uses the oldest credit first", () =>
    expect(
      applyMonthlyDebit(875, [
        { amount: 1200, date: "2027-04-01" },
        { amount: 600, date: "2027-01-01" },
      ]).credit,
    ).toEqual([{ amount: 925, date: "2027-04-01" }]));
});

describe("payout sweep", () => {
  it("off → payout goes to the bank", () =>
    expect(sweepPayout("off", [], 1800, "2027-01-15")).toEqual({ credit: [], toBank: 1800 }));

  it("cover interest → payout becomes credit", () =>
    expect(sweepPayout("interest", [], 1800, "2027-01-15")).toEqual({
      credit: [{ amount: 1800, date: "2027-01-15" }],
      toBank: 0,
    }));

  it("reduce loan → credit unused for 3 months goes to principal", () => {
    const credit = [
      { amount: 500, date: "2027-01-10" }, // 3 months old on 10 Apr → principal
      { amount: 700, date: "2027-03-15" }, // still young → kept
    ];
    expect(creditToPrincipal("interest_and_principal", credit, "2027-04-10")).toEqual({
      credit: [{ amount: 700, date: "2027-03-15" }],
      toPrincipal: 500,
    });
  });

  it("cover interest only → credit never goes to principal", () =>
    expect(creditToPrincipal("interest", [{ amount: 500, date: "2026-01-01" }], "2027-04-10").toPrincipal).toBe(0));

  it("₹1,800 credit ÷ ₹1,200/month → covers 1.5 months", () => expect(creditCoverMonths(1800, 1200)).toBe(1.5));
  it("rounds down, never overstates: ₹1,999 ÷ ₹1,200 → 1.6", () => expect(creditCoverMonths(1999, 1200)).toBe(1.6));
  it("no interest due → 0 (no divide-by-zero)", () => expect(creditCoverMonths(1000, 0)).toBe(0));

  it("closing the loan refunds leftover credit", () =>
    expect(closureRefund([{ amount: 925, date: "2027-01-01" }, { amount: 75.5, date: "2027-02-01" }])).toBe(1000.5));
});

describe("withdraw quick picks never offer the full amount", () => {
  it("₹3L available → ₹50k, ₹1L, ₹2L", () => expect(quickPicks(300000)).toEqual([50000, 100000, 200000]));
  it("₹1L available → ₹10k, ₹25k, ₹50k (not ₹1L)", () => expect(quickPicks(100000)).toEqual([10000, 25000, 50000]));
  it("₹60k available → up to ₹50k", () => expect(quickPicks(60000)).toEqual([10000, 25000, 50000]));
  it("₹5k available → no chips", () => expect(quickPicks(5000)).toEqual([]));
  it("validates amounts", () => {
    expect(validateWithdraw(0, 1000)).toBe("zero");
    expect(validateWithdraw(1001, 1000)).toBe("over_available");
    expect(validateWithdraw(1000, 1000)).toBe(null);
  });
  it("minimum ₹1,000: ₹999 is too small; over-available wins when both apply", () => {
    expect(validateWithdraw(999, 50000)).toBe("below_min");
    expect(validateWithdraw(500, 194)).toBe("over_available");
  });
  it("₹194 left counts as limit used up; ₹1,000 left doesn't", () => {
    expect(canWithdraw(194)).toBe(false);
    expect(canWithdraw(1000)).toBe(true);
  });
});

describe("quickPicks never lead into a warning band", () => {
  it("₹63.3L available, nothing drawn: safe max ₹47.5L → [₹5L, ₹10L, ₹25L], no ₹50L", () =>
    expect(quickPicks(63_31_465, safeWithdrawMax(0, 63_31_465))).toEqual([5_00_000, 10_00_000, 25_00_000]));
  it("already at a 25% cushion: no safe room → no chips (the user types an amount)", () =>
    expect(quickPicks(56_040, safeWithdrawMax(1_68_120, 2_24_160))).toEqual([]));
  it("demo: ₹2,24,160 available, safe max ₹1,68,120 → [₹25k, ₹50k, ₹1L]", () =>
    expect(quickPicks(2_24_160, safeWithdrawMax(0, 2_24_160))).toEqual([25_000, 50_000, 1_00_000]));
});

describe("safeWithdrawMax: the most you can take and keep a 25% cushion", () => {
  it("nothing drawn: ₹2,00,000 limit → ₹1,50,000", () => expect(safeWithdrawMax(0, 2_00_000)).toBe(1_50_000));
  it("₹50,000 already drawn → ₹1,00,000 more", () => expect(safeWithdrawMax(50_000, 2_00_000)).toBe(1_00_000));
  it("already past the safe line → 0, never negative", () => expect(safeWithdrawMax(1_80_000, 2_00_000)).toBe(0));
  it("rounds down to whole rupees", () => expect(safeWithdrawMax(0, 1_001)).toBe(750));
});
