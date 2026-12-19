import { describe, expect, it } from "vitest";
import { mk } from "./fixtures";
import { marginCallPlan } from "./marginCall";

// Equity fund pledged: ₹1L value → lending limit ₹50,000 (50%), margin call above ₹60,000 (60%).
// Liquid fund unpledged: ₹50,000 value → would add ₹40,000 to the limit (80%).
const eq = mk("eq", "equity_mf", 1000, 100);
const liq = mk("liq", "liquid_mf", 100, 500);
const all = { eq: 1000 };

describe("marginCallPlan: ₹70,000 owed, trigger ₹60,000, lending limit ₹50,000", () => {
  const p = marginCallPlan([eq, liq], all, ["eq"], 70000);

  it("in a margin call, ₹20,000 short (back to the lending limit, not just the trigger)", () => {
    expect(p.inCall).toBe(true);
    expect(p.callLimit).toBe(60000);
    expect(p.limit).toBe(50000);
    expect(p.shortfall).toBe(20000);
  });
  it("₹25,000 restores a 25% cushion (₹70,000 − 75% × ₹60,000)", () => expect(p.repaySafe).toBe(25000));
  it("repaying the shortfall really ends the call", () =>
    expect(marginCallPlan([eq, liq], all, ["eq"], 70000 - p.shortfall, true).inCall).toBe(false));
  it("repaying only ₹10,001 (just under the trigger) does not", () =>
    expect(marginCallPlan([eq, liq], all, ["eq"], 59999, true).shortfall).toBe(9999));
  it("pledge more: the liquid fund adds ₹40,000 → covers it", () =>
    expect(p.pledge).toEqual({ ids: ["liq"], adds: 40000, covers: true, stillShort: 0 }));
  it("do nothing: lender sells 20,000 ÷ (₹100 × 50%) = 400 units (₹40,000); ₹30,000 owed = 600 × ₹100 × 50%", () => {
    expect(p.sale.sales).toEqual([{ holdingId: "eq", units: 400, price: 100, proceeds: 40000 }]);
    expect(p.sale.loanAfter).toBe(30000);
    expect(p.sale.limitAfter).toBe(30000);
    expect(p.sale.uncovered).toBe(0);
  });
});

describe("marginCallPlan: extra units of a holding that's already pledged", () => {
  // 1,500 units held, 1,000 pledged. The 500 free units add 500 × ₹100 × 50% = ₹25,000.
  const more = mk("eq", "equity_mf", 1500, 100);
  const p = marginCallPlan([more], all, ["eq"], 70000);
  it("the free units don't count toward the loan until pledged", () => expect(p.limit).toBe(50000));
  it("pledging them covers the ₹20,000 shortfall", () =>
    expect(p.pledge).toEqual({ ids: ["eq"], adds: 25000, covers: true, stillShort: 0 }));
  it("and the call is over once they're pledged", () =>
    expect(marginCallPlan([more], { eq: 1500 }, ["eq"], 70000, true).inCall).toBe(false));
});

describe("marginCallPlan: a deep shortfall", () => {
  // ₹1,10,000 owed vs a ₹50,000 limit → ₹60,000 short.
  const p = marginCallPlan([eq, liq], all, ["eq"], 110000);
  it("pledging the liquid fund leaves ₹20,000 still short", () =>
    expect(p.pledge).toEqual({ ids: ["liq"], adds: 40000, covers: false, stillShort: 20000 }));
  it("selling needs 1,200 units but only 1,000 exist: all sold (₹1L), ₹10,000 still owed", () => {
    expect(p.sale.sales[0].units).toBe(1000);
    expect(p.sale.loanAfter).toBe(10000);
    expect(p.sale.uncovered).toBe(10000);
  });
});

describe("marginCallPlan edge cases", () => {
  it("not in a call → zero shortfall, nothing sold", () => {
    const p = marginCallPlan([eq], all, ["eq"], 55000);
    expect(p.inCall).toBe(false);
    expect(p.shortfall).toBe(0);
    expect(p.sale.sales).toEqual([]);
  });
  it("nothing left to pledge → covers is false", () =>
    expect(marginCallPlan([eq], all, ["eq"], 70000).pledge).toEqual({ ids: [], adds: 0, covers: false, stillShort: 20000 }));
  it("shortfall rounds UP to whole rupees: ₹60,000.40 − ₹50,000 → ₹10,001", () =>
    expect(marginCallPlan([eq], all, ["eq"], 60000.4).shortfall).toBe(10001));
});
