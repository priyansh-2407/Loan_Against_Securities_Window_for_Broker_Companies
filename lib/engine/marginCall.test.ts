import { describe, expect, it } from "vitest";
import { mk } from "./fixtures";
import { marginCallPlan } from "./marginCall";

// Equity fund pledged: ₹1L value → margin-call limit ₹60,000 (60%).
// Liquid fund unpledged: ₹50,000 value → would add ₹42,500 of room (85%).
const eq = mk("eq", "equity_mf", 1000, 100);
const liq = mk("liq", "liquid_mf", 100, 500);

describe("marginCallPlan: ₹70,000 owed against a ₹60,000 margin-call limit", () => {
  const p = marginCallPlan([eq, liq], ["eq"], ["eq"], 70000);

  it("in a margin call, ₹10,000 short", () => {
    expect(p.inCall).toBe(true);
    expect(p.callLimit).toBe(60000);
    expect(p.shortfall).toBe(10000);
  });
  it("repay: ₹10,000 ends it; ₹25,000 restores 25% (₹70,000 − 75% × ₹60,000)", () => {
    expect(p.repayMin).toBe(10000);
    expect(p.repaySafe).toBe(25000);
  });
  it("pledge more: the liquid fund adds ₹42,500 of room → covers it", () =>
    expect(p.pledge).toEqual({ ids: ["liq"], callAdds: 42500, covers: true, stillShort: 0 }));
  it("do nothing: lender sells 10,000 ÷ (₹100 × 40%) = 250 units (₹25,000)", () => {
    expect(p.sale.sales).toEqual([{ holdingId: "eq", units: 250, price: 100, proceeds: 25000 }]);
    expect(p.sale.loanAfter).toBe(45000);
    expect(p.sale.uncovered).toBe(0);
  });
});

describe("marginCallPlan: a deep shortfall", () => {
  // ₹1,10,000 owed vs ₹60,000 → ₹50,000 short.
  const p = marginCallPlan([eq, liq], ["eq"], ["eq"], 110000);
  it("pledging the liquid fund leaves ₹7,500 still short", () =>
    expect(p.pledge).toEqual({ ids: ["liq"], callAdds: 42500, covers: false, stillShort: 7500 }));
  it("selling needs 1,250 units but only 1,000 exist: all sold (₹1L), ₹10,000 still owed", () => {
    expect(p.sale.sales[0].units).toBe(1000);
    expect(p.sale.loanAfter).toBe(10000);
    expect(p.sale.uncovered).toBe(10000);
  });
});

describe("marginCallPlan edge cases", () => {
  it("not in a call → zero shortfall, nothing sold", () => {
    const p = marginCallPlan([eq], ["eq"], ["eq"], 50000);
    expect(p.inCall).toBe(false);
    expect(p.shortfall).toBe(0);
    expect(p.sale.sales).toEqual([]);
  });
  it("nothing left to pledge → covers is false", () =>
    expect(marginCallPlan([eq], ["eq"], ["eq"], 70000).pledge).toEqual({ ids: [], callAdds: 0, covers: false, stillShort: 10000 }));
  it("shortfall rounds UP to whole rupees: ₹60,000.40 owed → ₹1", () =>
    expect(marginCallPlan([eq], ["eq"], ["eq"], 60000.4).shortfall).toBe(1));
});
