import { describe, expect, it } from "vitest";
import { mk } from "./fixtures";
import { redeemCosts, redeemVsBorrow } from "./redeemVsBorrow";

// Equity fund bought 18 Apr 2026 at ₹85, now ₹100 (15% gain), today 18 Dec 2026 (244 days held).
const fund = mk("f", "equity_mf", 5000, 100, { avgCost: 85, buyDate: "2026-04-18" });
const base = { amount: 200000, months: 6, holding: fund, today: "2026-12-18" };

describe("redeem vs borrow: ₹2L for 6 months from an equity fund held 8 months", () => {
  const r = redeemVsBorrow(base);

  it("exit load 1% (inside 1 year) = ₹2,000", () => expect(r.redeem.exitLoad).toBe(2000));
  it("short-term tax: 15% gain on ₹2L = ₹30,000 × 20% = ₹6,000", () => expect(r.redeem.tax).toBe(6000));
  it("certain redeem cost = ₹8,000", () => expect(r.redeem.certain).toBe(8000));
  it("growth given up at 12%/yr for 6 months = ₹2L × (√1.12 − 1) = ₹11,660.10", () =>
    expect(r.redeem.growthForgone).toBeCloseTo(11660.1, 1));
  it("borrow: ₹2L × 10.5% × 6/12 = ₹10,500 + ₹999 fee = ₹11,499", () => {
    expect(r.borrow.interest).toBe(10500);
    expect(r.borrow.total).toBe(11499);
  });
  it("certain costs only: borrowing is cheaper if repaid within 4 months (₹7,999 ≤ ₹8,000; month 5 is ₹9,749)", () =>
    expect(r.breakevenCertainMonths).toBe(4));
  it("with 12% expected growth, borrowing stays cheaper through the 5-year horizon", () => {
    expect(r.breakevenWithGrowthMonths).toBe(60);
    expect(r.withGrowthBeyondHorizon).toBe(true);
  });
  it("cheaper for 6 months (counting growth): borrow", () => expect(r.cheaper).toBe("borrow"));
});

describe("redeem vs borrow edge cases", () => {
  it("held 2 years with a small gain: no exit load, gain under ₹1.25L exemption → no tax; certain break-even 0", () => {
    const old = mk("o", "equity_mf", 5000, 100, { avgCost: 85, buyDate: "2024-12-01" });
    const r = redeemVsBorrow({ ...base, holding: old });
    expect(r.redeem.exitLoad).toBe(0);
    expect(r.redeem.tax).toBe(0);
    expect(r.breakevenCertainMonths).toBe(0); // on certain costs alone, redeeming is cheaper
  });

  it("long-term gain above the exemption: (₹2L − ₹1.25L) × 12.5% = ₹9,375", () => {
    const old = mk("o", "equity_mf", 5000, 100, { avgCost: 0.0001, buyDate: "2020-01-01" });
    const r = redeemVsBorrow({ ...base, holding: old });
    expect(r.redeem.tax).toBeCloseTo(9375, 0);
  });

  it("liquid fund: no exit load; ₹10k gain on ₹1L taxed at 30% slab = ₹3,000", () => {
    const liq = mk("l", "liquid_mf", 1000, 100, { avgCost: 90, buyDate: "2026-06-01" });
    const r = redeemVsBorrow({ ...base, amount: 100000, holding: liq });
    expect(r.redeem.exitLoad).toBe(0);
    expect(r.redeem.tax).toBeCloseTo(3000);
  });

  it("a fund at a loss has no tax", () => {
    const loss = mk("x", "equity_mf", 1000, 100, { avgCost: 120, buyDate: "2026-06-01" });
    expect(redeemVsBorrow({ ...base, holding: loss }).redeem.tax).toBe(0);
  });

  it("fee already paid → fee 0", () => expect(redeemVsBorrow({ ...base, feeAlreadyPaid: true }).borrow.fee).toBe(0));

  it("lower growth assumption (6%) can make redeeming cheaper over a long period", () => {
    const r = redeemVsBorrow({ ...base, months: 36, expectedReturn: 0.06 });
    expect(r.cheaper).toBe("redeem");
    expect(r.breakevenWithGrowthMonths).toBeLessThan(36);
  });
});

describe("redeemCosts (sell-order hints)", () => {
  it("selling ₹20,000 of the 8-month-old fund: exit load ₹200, tax ₹600 (15% gain × 20%)", () =>
    expect(redeemCosts(fund, 20000, "2026-12-18")).toEqual({ exitLoad: 200, tax: 600 }));
});
