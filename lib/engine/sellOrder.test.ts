import { describe, expect, it } from "vitest";
import { eligibleLimit } from "./eligibility";
import { mk } from "./fixtures";
import { cushion } from "./risk";
import { costToCover, defaultSellOrder, planForcedSale, suggestReserve } from "./sellOrder";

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
