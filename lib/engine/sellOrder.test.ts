import { describe, expect, it } from "vitest";
import { eligibleLimit } from "./eligibility";
import { mk } from "./fixtures";
import { cushion } from "./risk";
import { costToCover, defaultSellOrder, planForcedSale } from "./sellOrder";

describe("planForcedSale: x = shortfall ÷ (price × (1 − LTV))", () => {
  it("equity fund: ₹20k shortfall at ₹100, LTV 50% → sell 400 units (₹40k); loan ₹30k = limit ₹30k", () => {
    const a = mk("a", "equity_mf", 1000, 100); // limit ₹50,000
    const p = planForcedSale([a], ["a"], ["a"], 70000); // shortfall ₹20,000
    expect(p.sales).toEqual([{ holdingId: "a", units: 400, price: 100, proceeds: 40000 }]);
    expect(p.loanAfter).toBe(30000);
    expect(p.limitAfter).toBe(30000); // 600 units × ₹100 × 50%
    expect(p.uncovered).toBe(0);
  });

  it("liquid fund: ₹20k shortfall at LTV 80% → sell 1,000 units (₹1,00,000)", () => {
    const l = mk("l", "liquid_mf", 2000, 100); // limit ₹1,60,000
    const p = planForcedSale([l], ["l"], ["l"], 180000);
    expect(p.sales[0].units).toBe(1000);
    expect(p.totalProceeds).toBe(100000);
    expect(p.loanAfter).toBe(80000);
    expect(p.limitAfter).toBeCloseTo(80000);
  });

  it("shares round UP to whole units: need 4.8 → sell 5", () => {
    const r = mk("r", "share", 100, 2500); // limit ₹1,25,000
    const p = planForcedSale([r], ["r"], ["r"], 131000); // shortfall 6,000 → 6000 / 1250 = 4.8
    expect(p.sales[0].units).toBe(5);
    expect(p.totalProceeds).toBe(12500);
    expect(p.loanAfter).toBe(118500);
    expect(p.limitAfter).toBe(118750); // 95 × 2,500 × 50%
    expect(p.uncovered).toBe(0);
  });

  it("mutual funds round up to 3 decimals and the loan ends inside the limit", () => {
    const a = mk("a", "equity_mf", 1000, 123.45); // limit ₹61,725
    const p = planForcedSale([a], ["a"], ["a"], 70000); // shortfall 8,275 → 8275 / 61.725 = 134.0624…
    expect(p.sales[0].units).toBe(134.063);
    expect(cushion(p.loanAfter, p.limitAfter)).toBeGreaterThanOrEqual(0);
  });

  it("spills to the next holding when the first runs out", () => {
    const a = mk("a", "equity_mf", 100, 100); // ₹10k value, ₹5k limit
    const b = mk("b", "equity_mf", 1000, 100); // ₹1L value, ₹50k limit
    // drawn ₹65,000, limit ₹55,000 → shortfall ₹10,000.
    // A needs 200 units but has 100 → sell all (₹10k). Loan ₹55k, limit ₹50k → shortfall ₹5k.
    // B: 5,000 ÷ 50 = 100 units (₹10k). Loan ₹45k = limit ₹45k.
    const p = planForcedSale([a, b], ["a", "b"], ["a", "b"], 65000);
    expect(p.sales.map((s) => [s.holdingId, s.units])).toEqual([
      ["a", 100],
      ["b", 100],
    ]);
    expect(p.loanAfter).toBe(45000);
    expect(p.limitAfter).toBe(45000);
  });

  it("follows the user's order, not the array order", () => {
    const a = mk("a", "equity_mf", 1000, 100);
    const b = mk("b", "equity_mf", 1000, 100);
    const p = planForcedSale([a, b], ["b", "a"], ["a", "b"], 110000); // shortfall ₹10k
    expect(p.sales.map((s) => s.holdingId)).toEqual(["b"]);
  });

  it("reports what's still uncovered if everything pledged is sold", () => {
    const a = mk("a", "equity_mf", 100, 100); // ₹10k value, ₹5k limit
    const p = planForcedSale([a], ["a"], ["a"], 20000);
    expect(p.sales[0].units).toBe(100);
    expect(p.loanAfter).toBe(10000);
    expect(p.uncovered).toBe(10000);
  });

  it("never sells unpledged holdings even if listed in the order", () => {
    const a = mk("a", "equity_mf", 1000, 100);
    const b = mk("b", "equity_mf", 1000, 100);
    const p = planForcedSale([a, b], ["b", "a"], ["a"], 60000);
    expect(p.sales.map((s) => s.holdingId)).toEqual(["a"]);
  });

  it("no shortfall → sells nothing", () => {
    const a = mk("a", "equity_mf", 1000, 100);
    expect(planForcedSale([a], ["a"], ["a"], 40000).sales).toEqual([]);
  });

  it("loan always ends within the limit when collateral is enough", () => {
    const hs = [mk("l", "liquid_mf", 333.333, 101.7), mk("r", "share", 37, 2911.4), mk("e", "reit", 410, 381.2)];
    const ids = hs.map((h) => h.id);
    const limit = eligibleLimit(hs, ids);
    const p = planForcedSale(hs, ["l", "r", "e"], ids, limit + 25000);
    expect(p.uncovered).toBe(0);
    expect(p.loanAfter).toBeLessThanOrEqual(p.limitAfter + 1e-6);
  });
});

describe("costToCover ₹10k shortfall (sell-order hint)", () => {
  it("equity fund (50%) → ₹20,000", () => expect(costToCover(mk("a", "equity_mf", 1, 1))).toBeCloseTo(20000));
  it("liquid fund (80%) → ₹50,000", () => expect(costToCover(mk("a", "liquid_mf", 1, 1))).toBeCloseTo(50000));
  it("REIT (40%) → ₹16,667", () => expect(costToCover(mk("a", "reit", 1, 1))).toBeCloseTo(16666.67, 1));
});

describe("defaultSellOrder: least volatile first", () => {
  const hs = [
    mk("flexi", "equity_mf", 10, 10),
    mk("rel", "share", 10, 10),
    mk("liq", "liquid_mf", 10, 10),
    mk("reit", "reit", 10, 10),
    mk("nifty", "equity_mf", 10, 10, { isIndexFund: true }),
    mk("fut", "fno", 10, 10),
  ];

  it("liquid → index → flexi-cap → share → REIT; F&O excluded", () =>
    expect(defaultSellOrder(hs, hs.map((h) => h.id))).toEqual(["liq", "nifty", "flexi", "rel", "reit"]));

  it("only pledged holdings", () => expect(defaultSellOrder(hs, ["rel", "liq"])).toEqual(["liq", "rel"]));
});
