import { describe, expect, it } from "vitest";
import { CONFIG } from "@/config/defaults";
import { collateral, cushion, cushionBand, callLimit, eligibleLimit } from "@/lib/engine";
import { crash2020, crashFall, safeLevel } from "./crash";
import { DEMO_PORTFOLIO } from "./portfolio";

/** Pins the findings quoted in the case study, so a data or rule change can't silently alter them. */
describe("2020 crash findings", () => {
  const pick = (share: number) => {
    const r = crash2020(share);
    return [r.warnDate, r.callDate, r.advanceDays];
  };
  it("50% of the limit: no warning, no margin call", () => expect(pick(0.5)).toEqual([null, null, null]));
  it("70%: warned on the worst day, never called", () => expect(pick(0.7)).toEqual(["2020-03-23", null, null]));
  it("90%: 6 days of warning; repaying once avoids the call", () => {
    expect(pick(0.9)).toEqual(["2020-03-12", "2020-03-18", 6]);
    expect(crash2020(0.9).ifActed!.callDate).toBeNull();
  });
  it("100%: first warned 42 days ahead, but steadily only from 27 Feb (18 days); one repayment back to 40% avoids the call", () => {
    expect(pick(1)).toEqual(["2020-02-03", "2020-03-16", 42]);
    const r = crash2020(1);
    expect([r.steadyFrom, r.steadyDays]).toEqual(["2020-02-27", 18]);
    expect(r.ifActed!.callDate).toBeNull();
  });
  it("warning level at 90% drawn: 15% → 6 days, 20% → 9, 25% → 72 (on almost from day one)", () => {
    const at = (amber: number) => crash2020(0.9, { ...CONFIG, alert: { ...CONFIG.alert, amber } }).advanceDays;
    expect([0.15, 0.2, 0.25].map(at)).toEqual([6, 9, 72]);
    // At the full limit, a 20% level is already on when the loan is taken.
    expect(crash2020(1, { ...CONFIG, alert: { ...CONFIG.alert, amber: 0.2 } }).warnDate).toBe("2020-01-01");
  });
});

describe("green means the loan would have survived 2020", () => {
  const only = (...ids: string[]) => DEMO_PORTFOLIO.filter((h) => ids.includes(h.id));
  const demo = only("nifty", "flexi", "reliance", "embassy");

  it("how far each margin-call limit fell: demo mix 33%, Nifty fund 37%, Reliance 41%, liquid fund 0%", () => {
    const pct = (hs: typeof demo) => Math.round(crashFall(hs)! * 1000) / 10;
    expect([pct(demo), pct(only("nifty")), pct(only("reliance")), pct(only("liquid"))]).toEqual([33.1, 37.5, 41.4, 0]);
  });

  it("green starts at 40%, or 42% if only Reliance is pledged", () => {
    expect(safeLevel(crashFall(demo))).toBe(0.4);
    expect(safeLevel(crashFall(only("reliance")))).toBe(0.42);
  });

  it("agrees with the day-by-day replay at every loan size from 10% to 100% of the limit", () => {
    const ids = demo.map((h) => h.id);
    for (let share = 0.1; share <= 1.0001; share += 0.01) {
      const c = cushion(eligibleLimit(demo, ids) * share, callLimit(demo, ids));
      const survived = crash2020(share).callDate === null;
      expect(c >= crashFall(demo)!).toBe(survived);
      if (cushionBand(c) === "green") expect(survived).toBe(true);
    }
  });

  it("the old 25% 'safe' level did NOT survive: borrowing 90% left 25.4% and was called", () =>
    expect(crash2020(0.9).callDate).toBe("2020-03-18"));

  it("makes no claim without 2020 prices, or with nothing pledged", () => {
    expect(crashFall([{ ...demo[0], id: "unknown" }])).toBeNull();
    expect(crashFall(collateral(demo, {}))).toBeNull();
    expect(safeLevel(null)).toBe(0.4);
  });
});
