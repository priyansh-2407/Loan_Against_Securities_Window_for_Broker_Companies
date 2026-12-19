import { describe, expect, it } from "vitest";
import { CONFIG } from "@/config/defaults";
import { mk } from "./fixtures";
import { priceOn, replay, worstFall } from "./replay";

// ₹2,00,000 fund: lends 50% = ₹1,00,000, margin call at 60% of value.
const fund = mk("f", "equity_mf", 1000, 200);
const dates = ["2020-03-02", "2020-03-03", "2020-03-06", "2020-03-09", "2020-03-12"];
// Real prices on a different scale (80 → …): only the % change matters.
const prices = { f: [["2020-02-28", 80], ["2020-03-03", 76], ["2020-03-06", 72], ["2020-03-09", 64], ["2020-03-12", 60]] as const };
const run = (drawShare: number, cfg = CONFIG as Parameters<typeof replay>[1]) =>
  replay({ holdings: [fund], pledgedIds: ["f"], prices, dates, drawShare }, cfg);

describe("priceOn", () => {
  it("carries the last price over a holiday, and never looks ahead", () => {
    expect(priceOn(prices.f, "2020-03-02")).toBe(80);
    expect(priceOn(prices.f, "2020-03-08")).toBe(72);
    expect(priceOn(prices.f, "2020-02-01")).toBeNull();
  });
});

describe("worstFall: the cushion a loan needed on day one", () => {
  it("₹200 fund falling 25% at worst → limit ₹1,20,000 to ₹90,000 → 25%", () =>
    expect(worstFall([fund], prices, dates)).toBeCloseTo(0.25));
  it("a loan with exactly that cushion survives; one rupee more doesn't", () => {
    const safe = 120000 * (1 - worstFall([fund], prices, dates));
    const worstLimit = Math.min(...run(1).days.map((d) => d.value * d.callLtv));
    expect(safe).toBeCloseTo(worstLimit);
  });
});

describe("crash replay", () => {
  it("follows real % changes from the demo value: −5%, −10%, −20%, −25%", () =>
    expect(run(1).days.map((d) => Math.round(d.value))).toEqual([200000, 190000, 180000, 160000, 150000]));

  it("full limit drawn (₹1,00,000): 16.7% cushion, warns at −5%, margin call at −20%, 6 days apart", () => {
    const r = run(1);
    expect(r.drawn).toBe(100000);
    expect(r.days[0].cushion).toBeCloseTo(1 - 100000 / 120000);
    expect(r.days[1].cushion).toBeCloseTo(1 - 100000 / 114000); // 12.3% → warning
    expect(r.warnDate).toBe("2020-03-03");
    expect(r.days[2].cushion).toBeCloseTo(1 - 100000 / 108000); // 7.4%, still no call
    expect(r.callDate).toBe("2020-03-09"); // limit ₹96,000 < ₹1,00,000
    expect(r.advanceDays).toBe(6);
    expect(r.worst.shortfall).toBeCloseTo(10000); // ₹1,00,000 − ₹90,000
    expect(r.worst.ltv).toBeCloseTo(100000 / 150000);
  });

  it("acting on the warning: repay ₹31,600 at −5%, which avoids the margin call", () => {
    // Warning day limit ₹1,14,000 → safe loan = 60% = ₹68,400 → repay ₹31,600.
    // Later limits are ₹1,08,000, ₹96,000 and ₹90,000, all above ₹68,400.
    const { ifActed } = run(1);
    expect(ifActed!.repay).toBeCloseTo(31600, 0);
    expect(ifActed!.callDate).toBeNull();
  });

  it("half the limit drawn: never near a margin call, so no warning either", () => {
    const r = run(0.5);
    expect(r.worst.cushion).toBeCloseTo(1 - 50000 / 90000); // 44%
    expect([r.warnDate, r.callDate, r.advanceDays]).toEqual([null, null, null]);
  });

  it("an earlier warning level never warns later", () => {
    const at = (amber: number) => run(0.85, { ...CONFIG, alert: { ...CONFIG.alert, amber } }).warnDate;
    expect(at(0.25)! <= at(0.15)!).toBe(true);
  });

  it("a missing price series is an error, not a silent zero", () =>
    expect(() => replay({ holdings: [fund], pledgedIds: ["f"], prices: {}, dates, drawShare: 1 })).toThrow("No price"));
});
