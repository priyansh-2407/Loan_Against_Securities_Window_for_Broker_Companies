import { describe, expect, it } from "vitest";
import { mk } from "./fixtures";
import { alignSeries, replay } from "./replay";

// One equity fund, 1,000 units. Prices over 5 trading days (Mon–Thu, then next Mon).
const fund = mk("a", "equity_mf", 1000, 100);
const series = {
  a: [
    { date: "2020-03-02", price: 100 }, // lending limit ₹50,000 · margin-call limit ₹60,000
    { date: "2020-03-03", price: 95 }, //  margin-call limit ₹57,000
    { date: "2020-03-04", price: 88 }, //  ₹52,800
    { date: "2020-03-05", price: 84 }, //  ₹50,400
    { date: "2020-03-09", price: 78 }, //  ₹46,800
  ],
};

describe("crash replay (cushion against the 60% margin-call line)", () => {
  it("100% drawn (₹50,000): warning on 3 Mar (cushion 12.3%), margin call on 9 Mar (−6.8%)", () => {
    const r = replay([fund], series, 1);
    expect(r.drawn).toBe(50000);
    // cushions = 1 − 50,000 ÷ margin-call limit: 16.7%, 12.3%, 5.3%, 0.8%, −6.8%
    expect(r.days.map((d) => Number(d.cushion.toFixed(3)))).toEqual([0.167, 0.123, 0.053, 0.008, -0.068]);
    expect(r.earlyWarningDate).toBe("2020-03-03");
    expect(r.marginCallDate).toBe("2020-03-09");
    expect(r.tradingDaysOfWarning).toBe(3);
    expect(r.calendarDaysOfWarning).toBe(6);
  });

  it("LTV on day 1 at a full draw: ₹50k ÷ ₹1L = 50%, margin-call line at 60%", () => {
    const d0 = replay([fund], series, 1).days[0];
    expect(d0.ltv).toBeCloseTo(0.5);
    expect(d0.maxLtv).toBeCloseTo(0.6);
    expect(d0.limit).toBeCloseTo(50000);
    expect(d0.callLimit).toBeCloseTo(60000);
  });

  it("80% drawn (₹40,000): a 22% fall only reaches the warning (14.5% on 9 Mar), no margin call", () => {
    const r = replay([fund], series, 0.8);
    expect(r.earlyWarningDate).toBe("2020-03-09");
    expect(r.marginCallDate).toBeNull();
    expect(r.tradingDaysOfWarning).toBeNull();
  });

  it("50% drawn never gets close: no warning, worst cushion 1 − 25,000 ÷ 46,800 = 46.6%", () => {
    const r = replay([fund], series, 0.5);
    expect(r.earlyWarningDate).toBeNull();
    expect(r.marginCallDate).toBeNull();
    expect(r.worstCushion).toBeCloseTo(1 - 25000 / 46800);
  });
});

describe("alignSeries", () => {
  it("carries the last price forward over a different holiday calendar", () => {
    const { dates, prices } = alignSeries({
      a: [
        { date: "2020-03-02", price: 1 },
        { date: "2020-03-03", price: 2 },
        { date: "2020-03-04", price: 3 },
      ],
      b: [
        { date: "2020-03-02", price: 10 },
        { date: "2020-03-04", price: 30 },
      ],
    });
    expect(dates).toEqual(["2020-03-02", "2020-03-03", "2020-03-04"]);
    expect(prices.b).toEqual([10, 10, 30]);
  });
});
