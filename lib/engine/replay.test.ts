import { describe, expect, it } from "vitest";
import { mk } from "./fixtures";
import { alignSeries, replay } from "./replay";

// One equity fund, 1,000 units. Prices over 5 trading days (Mon–Thu, then next Mon).
const fund = mk("a", "equity_mf", 1000, 100);
const series = {
  a: [
    { date: "2020-03-02", price: 100 }, // limit ₹50,000
    { date: "2020-03-03", price: 95 }, //  ₹47,500
    { date: "2020-03-04", price: 88 }, //  ₹44,000
    { date: "2020-03-05", price: 84 }, //  ₹42,000
    { date: "2020-03-09", price: 78 }, //  ₹39,000
  ],
};

describe("crash replay", () => {
  it("80% drawn (₹40,000): warning fires on 4 Mar (cushion 9.1%), margin call on 9 Mar (−2.6%)", () => {
    const r = replay([fund], series, 0.8);
    expect(r.drawn).toBe(40000);
    // cushions: 20%, 15.8%, 9.1%, 4.8%, −2.6%
    expect(r.days.map((d) => Number(d.cushion.toFixed(3)))).toEqual([0.2, 0.158, 0.091, 0.048, -0.026]);
    expect(r.earlyWarningDate).toBe("2020-03-04");
    expect(r.marginCallDate).toBe("2020-03-09");
    expect(r.tradingDaysOfWarning).toBe(2);
    expect(r.calendarDaysOfWarning).toBe(5);
  });

  it("LTV on day 1: ₹40k ÷ ₹1L = 40%, margin-call line at 50%", () => {
    const d0 = replay([fund], series, 0.8).days[0];
    expect(d0.ltv).toBeCloseTo(0.4);
    expect(d0.maxLtv).toBeCloseTo(0.5);
  });

  it("50% drawn never breaches: no warning, no call", () => {
    const r = replay([fund], series, 0.5);
    expect(r.earlyWarningDate).toBeNull();
    expect(r.marginCallDate).toBeNull();
    expect(r.tradingDaysOfWarning).toBeNull();
    expect(r.worstCushion).toBeCloseTo(1 - 25000 / 39000);
  });

  it("100% drawn: warned on day 1 (cushion 0), call on day 2", () => {
    const r = replay([fund], series, 1);
    expect(r.earlyWarningDate).toBe("2020-03-02");
    expect(r.marginCallDate).toBe("2020-03-03");
    expect(r.tradingDaysOfWarning).toBe(1);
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
