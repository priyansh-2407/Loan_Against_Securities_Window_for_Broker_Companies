import { describe, expect, it } from "vitest";
import { collateral, freeHoldings, freeUnits, pledgeAll, removeSold } from "./collateral";
import { eligibleLimit } from "./eligibility";
import { mk } from "./fixtures";
import { pledgeSplit } from "./portfolio";

const fund = mk("fund", "equity_mf", 150, 100);
const share = mk("share", "share", 10, 2000);

describe("pledges are counted in units", () => {
  it("buying 50 more units doesn't raise the limit by itself: 100 pledged × ₹100 × 50% = ₹5,000", () =>
    expect(eligibleLimit(collateral([fund], { fund: 100 }), ["fund"])).toBe(5000));
  it("150 held, 100 pledged → 50 free", () => expect(freeUnits(fund, { fund: 100 })).toBe(50));
  it("a holding that was never pledged backs nothing", () => expect(collateral([share], { fund: 100 })[0].units).toBe(0));
  it("never counts more units than are held", () => expect(collateral([fund], { fund: 999 })[0].units).toBe(150));
  it("no floating-point dust: 0.3 held, 0.1 + 0.2 pledged → 0 free", () =>
    expect(freeUnits(mk("a", "equity_mf", 0.3, 100), { a: 0.1 + 0.2 })).toBe(0));
  it("pledgeAll skips holdings that aren't eligible", () =>
    expect(pledgeAll([fund, mk("f", "fno", 5, 10)])).toEqual({ fund: 150 }));
});

describe("freeHoldings: what Pledge more lists", () => {
  it("part pledged → only the 50 unpledged units; fully pledged → not listed", () =>
    expect(freeHoldings([fund, share], { fund: 100, share: 10 }).map((h) => [h.id, h.units])).toEqual([["fund", 50]]));
  it("never pledged → all its units", () =>
    expect(freeHoldings([fund, share], { fund: 150 }).map((h) => [h.id, h.units])).toEqual([["share", 10]]));
  it("futures can't be pledged, so they're never listed", () => expect(freeHoldings([mk("f", "fno", 5, 10)], {})).toEqual([]));
  it("everything pledged → empty", () => expect(freeHoldings([fund], { fund: 150 })).toEqual([]));
});

describe("a forced sale takes only pledged units", () => {
  it("sells 60 of the 100 pledged: 90 still held, 40 still pledged, 50 still free", () => {
    const r = removeSold([fund, share], { fund: 100 }, [{ holdingId: "fund", units: 60 }]);
    expect(r.holdings[0].units).toBe(90);
    expect(r.pledgedUnits).toEqual({ fund: 40 });
    expect(freeUnits(r.holdings[0], r.pledgedUnits)).toBe(50);
    expect(r.holdings[1].units).toBe(10);
  });
});

describe("pledgeSplit: the portfolio total stays whole, split into pledged and free", () => {
  it("100 of 150 fund units and no shares pledged → ₹10,000 pledged, ₹5,000 + ₹20,000 free", () =>
    expect(pledgeSplit([fund, share], { fund: 100 })).toEqual({ pledged: 10000, free: 25000, ineligible: 0 }));
  it("nothing pledged → all free", () => expect(pledgeSplit([fund], {})).toEqual({ pledged: 0, free: 15000, ineligible: 0 }));
  it("futures margin counts in the total but is never 'free to pledge': 75 × ₹3,000 = ₹2,25,000", () =>
    expect(pledgeSplit([fund, mk("f", "fno", 75, 3000)], { fund: 150 })).toEqual({ pledged: 15000, free: 0, ineligible: 225000 }));
  it("the parts add up to the rounded total even with paise: ₹100.60 = ₹50 + ₹51", () =>
    expect(pledgeSplit([mk("a", "equity_mf", 2, 50.3)], { a: 1 })).toEqual({ pledged: 50, free: 51, ineligible: 0 }));
});
