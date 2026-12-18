import { describe, expect, it } from "vitest";
import { eligibleAmount, eligibleLimit, holdingValue, isEligible, ltvFor } from "./eligibility";
import { mk } from "./fixtures";

describe("LTV by asset class (config/defaults.ts)", () => {
  it.each([
    ["equity_mf", 0.5],
    ["liquid_mf", 0.8],
    ["debt_mf", 0.8],
    ["share", 0.5],
    ["etf", 0.5],
    ["reit", 0.4],
    ["invit", 0.4],
    ["fno", 0],
    ["commodity_etf", 0],
  ] as const)("%s → %d", (kind, ltv) => expect(ltvFor(kind)).toBe(ltv));

  it("F&O and commodity ETFs are never eligible", () => {
    expect(isEligible(mk("f", "fno", 50, 200))).toBe(false);
    expect(isEligible(mk("g", "commodity_etf", 10, 60))).toBe(false);
    expect(isEligible(mk("e", "equity_mf", 10, 60))).toBe(true);
  });

  it("zero units is not eligible", () => expect(isEligible(mk("e", "equity_mf", 0, 60))).toBe(false));
});

describe("value and eligible amount", () => {
  it("value = units × price: 100.5 × ₹200 = ₹20,100", () =>
    expect(holdingValue(mk("a", "equity_mf", 100.5, 200))).toBe(20100));

  it("eligible = value × LTV: ₹20,100 equity fund → ₹10,050", () =>
    expect(eligibleAmount(mk("a", "equity_mf", 100.5, 200))).toBe(10050));
});

describe("eligibleLimit", () => {
  const eq = mk("eq", "equity_mf", 2000, 100); // ₹2,00,000 × 50% = ₹1,00,000
  const liq = mk("liq", "liquid_mf", 1000, 100); // ₹1,00,000 × 80% = ₹80,000
  const fno = mk("fno", "fno", 100, 1000); // ₹1,00,000 × 0% = 0

  it("sums pledged holdings: ₹1,00,000 + ₹80,000 = ₹1,80,000", () =>
    expect(eligibleLimit([eq, liq], ["eq", "liq"])).toBe(180000));

  it("ignores unpledged holdings", () => expect(eligibleLimit([eq, liq], ["eq"])).toBe(100000));

  it("F&O adds nothing even if 'pledged'", () => expect(eligibleLimit([eq, fno], ["eq", "fno"])).toBe(100000));

  it("caps at ₹1 crore: ₹3Cr of equity × 50% = ₹1.5Cr → ₹1Cr", () => {
    const big = mk("big", "equity_mf", 3_00_000, 100);
    expect(eligibleLimit([big], ["big"])).toBe(1_00_00_000);
  });

  it("no holdings → ₹0", () => expect(eligibleLimit([], [])).toBe(0));
});
