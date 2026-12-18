import { describe, expect, it } from "vitest";
import { callLimit } from "./eligibility";
import { mk } from "./fixtures";
import { cushion } from "./risk";
import { costToCover, defaultSellOrder, planForcedSale, suggestReserve } from "./sellOrder";

describe("planForcedSale: x = shortfall ÷ (price × (1 − margin-call LTV))", () => {
  // Shortfall is measured against the MARGIN-CALL limit: equity 60%, liquid 85%, shares 62.5%.
  it("equity fund: ₹20k shortfall at ₹100, margin call at 60% → sell 500 units (₹50k); loan ₹30k = call limit ₹30k", () => {
    const a = mk("a", "equity_mf", 1000, 100); // ₹1L value → margin-call limit ₹60,000
    const p = planForcedSale([a], ["a"], ["a"], 80000); // shortfall ₹20,000
    expect(p.sales).toEqual([{ holdingId: "a", units: 500, price: 100, proceeds: 50000 }]);
    expect(p.loanAfter).toBe(30000);
    expect(p.callLimitAfter).toBe(30000); // 500 units × ₹100 × 60%
    expect(p.uncovered).toBe(0);
  });

  it("liquid fund: ₹20k shortfall at 85% → 20,000 ÷ 15 = 1,333.334 units (₹1,33,333.40)", () => {
    const l = mk("l", "liquid_mf", 2000, 100); // ₹2L value → margin-call limit ₹1,70,000
    const p = planForcedSale([l], ["l"], ["l"], 190000);
    expect(p.sales[0].units).toBe(1333.334);
    expect(p.totalProceeds).toBeCloseTo(133333.4, 1);
    expect(p.loanAfter).toBeCloseTo(56666.6, 1);
    expect(p.loanAfter).toBeLessThanOrEqual(p.callLimitAfter); // ₹56,666.61
  });

  it("shares round UP to whole units: ₹4,500 short ÷ (₹2,500 × 37.5%) = 4.8 → sell 5", () => {
    const r = mk("r", "share", 100, 2500); // ₹2.5L value → margin-call limit ₹1,56,250 (62.5%)
    const p = planForcedSale([r], ["r"], ["r"], 160750);
    expect(p.sales[0].units).toBe(5);
    expect(p.totalProceeds).toBe(12500);
    expect(p.loanAfter).toBe(148250);
    expect(p.callLimitAfter).toBe(148437.5); // 95 × 2,500 × 62.5%
    expect(p.uncovered).toBe(0);
  });

  it("mutual funds round up to 3 decimals: ₹5,930 ÷ ₹49.38 = 120.0891… → 120.090, loan ends inside", () => {
    const a = mk("a", "equity_mf", 1000, 123.45); // margin-call limit ₹74,070
    const p = planForcedSale([a], ["a"], ["a"], 80000);
    expect(p.sales[0].units).toBe(120.09);
    expect(cushion(p.loanAfter, p.callLimitAfter)).toBeGreaterThanOrEqual(0); // ₹65,174.89 ≤ ₹65,174.93
  });

  it("spills to the next holding when the first runs out", () => {
    const a = mk("a", "equity_mf", 100, 100); // ₹10k value, ₹6k margin-call limit
    const b = mk("b", "equity_mf", 1000, 100); // ₹1L value, ₹60k margin-call limit
    // drawn ₹76,000 vs ₹66,000 → shortfall ₹10,000.
    // A needs 250 units but has 100 → sell all (₹10k). Loan ₹66k vs ₹60k → shortfall ₹6k.
    // B: 6,000 ÷ 40 = 150 units (₹15k). Loan ₹51k = 850 × ₹100 × 60% = ₹51k.
    const p = planForcedSale([a, b], ["a", "b"], ["a", "b"], 76000);
    expect(p.sales.map((s) => [s.holdingId, s.units])).toEqual([
      ["a", 100],
      ["b", 150],
    ]);
    expect(p.loanAfter).toBe(51000);
    expect(p.callLimitAfter).toBe(51000);
  });

  it("follows the user's order, not the array order", () => {
    const a = mk("a", "equity_mf", 1000, 100);
    const b = mk("b", "equity_mf", 1000, 100);
    const p = planForcedSale([a, b], ["b", "a"], ["a", "b"], 130000); // ₹1.2L margin-call limit → ₹10k short
    expect(p.sales.map((s) => s.holdingId)).toEqual(["b"]);
  });

  it("reports what's still uncovered if everything pledged is sold", () => {
    const a = mk("a", "equity_mf", 100, 100); // ₹10k value
    const p = planForcedSale([a], ["a"], ["a"], 20000);
    expect(p.sales[0].units).toBe(100);
    expect(p.loanAfter).toBe(10000);
    expect(p.uncovered).toBe(10000);
  });

  it("never sells unpledged holdings even if listed in the order", () => {
    const a = mk("a", "equity_mf", 1000, 100);
    const b = mk("b", "equity_mf", 1000, 100);
    const p = planForcedSale([a, b], ["b", "a"], ["a"], 70000);
    expect(p.sales.map((s) => s.holdingId)).toEqual(["a"]);
  });

  it("no shortfall → sells nothing (₹55k drawn is over the ₹50k lending limit but under the ₹60k trigger)", () => {
    const a = mk("a", "equity_mf", 1000, 100);
    expect(planForcedSale([a], ["a"], ["a"], 55000).sales).toEqual([]);
  });

  it("loan always ends within the margin-call limit when collateral is enough", () => {
    const hs = [mk("l", "liquid_mf", 333.333, 101.7), mk("r", "share", 37, 2911.4), mk("e", "reit", 410, 381.2)];
    const ids = hs.map((h) => h.id);
    const p = planForcedSale(hs, ["l", "r", "e"], ids, callLimit(hs, ids) + 25000);
    expect(p.uncovered).toBe(0);
    expect(p.loanAfter).toBeLessThanOrEqual(p.callLimitAfter + 1e-6);
  });
});

describe("costToCover ₹10k shortfall (sell-order hint): ₹10k ÷ (1 − margin-call LTV)", () => {
  it("equity fund (60%) → ₹25,000", () => expect(costToCover(mk("a", "equity_mf", 1, 1))).toBeCloseTo(25000));
  it("liquid fund (85%) → ₹66,667", () => expect(costToCover(mk("a", "liquid_mf", 1, 1))).toBeCloseTo(66666.67, 1));
  it("listed share (62.5%) → ₹26,667", () => expect(costToCover(mk("a", "share", 1, 1))).toBeCloseTo(26666.67, 1));
  it("REIT (60%) → ₹25,000", () => expect(costToCover(mk("a", "reit", 1, 1))).toBeCloseTo(25000));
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

describe("suggestReserve: keep ~15% of the limit unpledged, highest LTV first", () => {
  const eq = mk("eq", "equity_mf", 2000, 100); // eligible ₹1,00,000
  const sh = mk("sh", "share", 40, 1500); //  eligible ₹30,000
  const liq = mk("liq", "liquid_mf", 250, 100); // eligible ₹20,000 (80%)

  it("total ₹1.5L; liquid fund alone adds ₹20k = 13.3% < 15% → also keep the share (₹30k); reserve ₹50k", () =>
    expect(suggestReserve([eq, sh, liq])).toEqual(["liq", "sh"]));

  it("a liquid fund worth ≥15% on its own is enough", () => {
    const bigLiq = mk("liq", "liquid_mf", 500, 100); // ₹40k of ₹1.7L = 23.5%
    expect(suggestReserve([eq, sh, bigLiq])).toEqual(["liq"]);
  });

  it("always leaves something to pledge", () =>
    // liquid ₹20k of ₹1.2L = 16.7% ≥ 15% → reserve it; the equity fund is pledged.
    expect(suggestReserve([liq, eq])).toEqual(["liq"]));

  it("no token reserves: ₹50 of ₹20,050 can't fix anything, and ₹20k would be 99.8% → none", () => {
    const tiny = mk("t", "equity_mf", 1, 100);
    expect(suggestReserve([tiny, liq])).toEqual([]);
  });

  it("never reserves past 40%: skips a holding that's most of the limit", () => {
    // eligible: big share ₹5L, eq fund ₹1L, tiny share ₹600 → total ₹6,00,600, target ₹90,090, cap ₹2,40,240
    const big = mk("big", "share", 1000, 1000);
    const tiny = mk("tiny", "share", 1, 1200);
    // All LTV 50%: smallest first → tiny (₹600), then eq (₹1L, total ₹1,00,600 ≥ target), big never considered.
    expect(suggestReserve([big, eq, tiny])).toEqual(["tiny", "eq"]);
    // ₹10k fund is under the 15% target and the ₹5L share is over the cap → no good reserve exists.
    expect(suggestReserve([big, mk("eq2", "equity_mf", 200, 100)])).toEqual([]);
  });

  it("one holding → no reserve", () => expect(suggestReserve([eq])).toEqual([]));

  it("ignores ineligible holdings", () =>
    expect(suggestReserve([eq, mk("f", "fno", 10, 100), mk("g", "commodity_etf", 10, 100)])).toEqual([]));
});
