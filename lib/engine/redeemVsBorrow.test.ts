import { describe, expect, it } from "vitest";
import { mk } from "./fixtures";
import { redeemCosts, redeemVsBorrow, zeroTaxReason } from "./redeemVsBorrow";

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
  it("counting 12% growth over 6 months: ₹8,000 + ₹11,660.10 − ₹11,499 = borrowing costs ₹8,161.10 less", () =>
    expect(r.withGrowthGap).toBeCloseTo(8161.1, 1));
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
    expect(r.withGrowthGap).toBeLessThan(0);
  });

  it("no exit load or tax: fee makes borrowing dearer in month 1, growth makes it cheaper by month 6", () => {
    // Found in the browser: ₹1.9L from an index fund with nothing to pay on selling.
    // 1 month: interest ₹1,662.50 + fee ₹999 = ₹2,661.50 vs growth ₹1,802.87 → selling cheaper by ₹858.63.
    // 6 months: interest ₹9,975 + ₹999 = ₹10,974 vs growth ₹11,077.10 → borrowing cheaper by ₹103.10.
    const old = mk("o", "equity_mf", 2000, 100, { avgCost: 99, buyDate: "2024-01-01" });
    const one = redeemVsBorrow({ amount: 190000, months: 1, holding: old, today: "2026-12-18" });
    const six = redeemVsBorrow({ amount: 190000, months: 6, holding: old, today: "2026-12-18" });
    expect(one.breakevenCertainMonths).toBe(0);
    expect(one.withGrowthGap).toBeCloseTo(-858.63, 1);
    expect(six.withGrowthGap).toBeCloseTo(103.1, 1);
  });
});

describe("redeemCosts (sell-order hints)", () => {
  it("selling ₹20,000 of the 8-month-old fund: exit load ₹200, tax ₹600 (15% gain × 20%)", () =>
    expect(redeemCosts(fund, 20000, "2026-12-18")).toEqual({ exitLoad: 200, tax: 600 }));
});

describe("why the tax is ₹0", () => {
  const held = (avgCost: number, buyDate: string) => mk("x", "equity_mf", 1200, 171.42, { avgCost, buyDate });
  it("₹35,184 long-term gain is under the ₹1.25 lakh exemption", () =>
    expect(zeroTaxReason(held(142.1, "2024-08-12"), 205704, "2026-12-20")).toBe("exemption"));
  it("sold at a loss: no gain to tax", () => expect(zeroTaxReason(held(200, "2024-08-12"), 205704, "2026-12-20")).toBe("no_gain"));
  it("held under a year: taxed, so no reason needed", () =>
    expect(zeroTaxReason(held(142.1, "2026-08-12"), 205704, "2026-12-20")).toBeNull());
});

it("never compares past the 12-month loan term, even when borrowing would stay cheaper for longer", () => {
  // Big short-term gain: ₹2,00,000 bought for ₹50,000 → tax ₹30,000 + exit load ₹2,000. Interest is ₹1,750 a month + ₹999.
  const r = redeemVsBorrow({ amount: 200000, months: 12, holding: mk("g", "equity_mf", 1000, 200, { avgCost: 50, buyDate: "2026-06-01" }), today: "2026-12-20" });
  expect([r.breakevenCertainMonths, r.certainBeyondHorizon]).toEqual([12, true]);
});
