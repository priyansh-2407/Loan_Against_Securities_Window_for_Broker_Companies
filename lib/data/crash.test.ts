import { describe, expect, it } from "vitest";
import { CONFIG } from "@/config/defaults";
import { crash2020 } from "./crash";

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
  it("100%: first warned 42 days ahead, but steadily only from 27 Feb (18 days); one repayment isn't enough", () => {
    expect(pick(1)).toEqual(["2020-02-03", "2020-03-16", 42]);
    const r = crash2020(1);
    expect([r.steadyFrom, r.steadyDays]).toEqual(["2020-02-27", 18]);
    expect(r.ifActed!.callDate).toBe("2020-03-19");
  });
  it("warning level at 90% drawn: 15% → 6 days, 20% → 9, 25% → 72 (on almost from day one)", () => {
    const at = (amber: number) => crash2020(0.9, { ...CONFIG, alert: { ...CONFIG.alert, amber } }).advanceDays;
    expect([0.15, 0.2, 0.25].map(at)).toEqual([6, 9, 72]);
    // At the full limit, a 20% level is already on when the loan is taken.
    expect(crash2020(1, { ...CONFIG, alert: { ...CONFIG.alert, amber: 0.2 } }).warnDate).toBe("2020-01-01");
  });
});
