import { describe, expect, it } from "vitest";
import { collateral, freeUnits, pledgeAll, removeSold } from "./collateral";
import { eligibleLimit } from "./eligibility";
import { mk } from "./fixtures";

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

describe("a forced sale takes only pledged units", () => {
  it("sells 60 of the 100 pledged: 90 still held, 40 still pledged, 50 still free", () => {
    const r = removeSold([fund, share], { fund: 100 }, [{ holdingId: "fund", units: 60 }]);
    expect(r.holdings[0].units).toBe(90);
    expect(r.pledgedUnits).toEqual({ fund: 40 });
    expect(freeUnits(r.holdings[0], r.pledgedUnits)).toBe(50);
    expect(r.holdings[1].units).toBe(10);
  });
});
