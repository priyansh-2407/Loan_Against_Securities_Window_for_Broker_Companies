import { describe, expect, it } from "vitest";
import { callLimit, callLtvFor, fallAtFullLimit, eligibleAmount, eligibleLimit, holdingValue, isEligible, ltvFor } from "./eligibility";
import { mk } from "./fixtures";

describe("LTV by asset class (config/defaults.ts)", () => {
  it.each([
    ["equity_mf", 0.5],
    ["liquid_mf", 0.8],
    ["debt_mf", 0.8],
    ["share", 0.5],
    ["etf", 0.5],
    ["reit", 0.5],
    ["invit", 0.5],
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

describe("margin-call LTV: the buffer above what we lend", () => {
  it.each([
    ["equity_mf", 0.6],
    ["liquid_mf", 0.85],
    ["debt_mf", 0.85],
    ["share", 0.625], // demo assumption above RBI's 60% bank cap (labelled in the UI)
    ["etf", 0.6],
    ["reit", 0.6],
    ["invit", 0.6],
    ["fno", 0],
    ["commodity_etf", 0],
  ] as const)("%s → %d", (kind, ltv) => expect(callLtvFor(kind)).toBe(ltv));

  it("margin-call LTV is never below the lending LTV", () => {
    for (const k of ["equity_mf", "liquid_mf", "debt_mf", "share", "etf", "reit", "invit"] as const)
      expect(callLtvFor(k)).toBeGreaterThan(ltvFor(k));
  });
});

describe("callLimit: Σ value × margin-call LTV of pledged holdings", () => {
  const eq = mk("eq", "equity_mf", 2000, 100); // ₹2L × 60% = ₹1,20,000
  const sh = mk("sh", "share", 100, 1000); // ₹1L × 62.5% = ₹62,500
  const fno = mk("fno", "fno", 100, 1000);
  it("₹1,20,000 + ₹62,500 = ₹1,82,500; F&O and unpledged add nothing", () => {
    expect(callLimit([eq, sh, fno], ["eq", "sh", "fno"])).toBe(182500);
    expect(callLimit([eq, sh], ["eq"])).toBe(120000);
  });
  it("not capped at ₹1 crore: ₹3 crore of equity → ₹1.8 crore margin-call limit, ₹1 crore lending limit", () => {
    const big = mk("big", "equity_mf", 300000, 100);
    expect(callLimit([big], ["big"])).toBe(18000000);
    expect(eligibleLimit([big], ["big"])).toBe(10000000);
  });
});

describe("fallAtFullLimit: how far it can fall if you borrow all it allows", () => {
  it.each([["equity_mf", 1 / 6], ["share", 0.2], ["reit", 1 / 6], ["liquid_mf", 1 - 80 / 85], ["fno", 0]] as const)("%s → %d", (kind, fall) =>
    expect(fallAtFullLimit(kind)).toBeCloseTo(fall));
});
