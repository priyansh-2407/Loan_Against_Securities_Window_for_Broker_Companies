import { describe, expect, it } from "vitest";
import { mk } from "./fixtures";
import {
  alertTier,
  cureDaysLeft,
  cureDeadline,
  cushion,
  cushionBand,
  marketFalls,
  marketMoveFor,
  needsRiskConfirm,
  marginCall,
  maxSafeFall,
  stress,
} from "./risk";

describe("cushion = 1 − drawn ÷ limit", () => {
  it("₹75k of ₹1L → 25%", () => expect(cushion(75000, 100000)).toBeCloseTo(0.25));
  it("nothing drawn → 100%", () => expect(cushion(0, 100000)).toBe(1));
  it("no limit, nothing drawn → 0 (no divide-by-zero)", () => expect(cushion(0, 0)).toBe(0));
  it("no limit but money drawn → −100%", () => expect(cushion(100, 0)).toBe(-1));
  it("₹1.2L drawn on ₹1L → −20%", () => expect(cushion(120000, 100000)).toBeCloseTo(-0.2));
});

describe("cushionBand (withdraw screen): green ≥40%, amber 15–40%, red <15%", () => {
  it.each([
    [0.5, "green"],
    [0.4, "green"],
    [0.3999, "amber"],
    [0.15, "amber"],
    [0.1499, "red"],
    [-0.1, "red"],
  ] as const)("%d → %s", (c, band) => expect(cushionBand(c)).toBe(band));
});

describe("alertTier (default): red alert below 15%, the same line as the red band; margin call <0", () => {
  it.each([
    [0.15, "none"],
    [0.1499, "red"],
    [0, "red"],
    [-0.01, "margin_call"],
  ] as const)("%d → %s", (c, tier) => expect(alertTier(c)).toBe(tier));
});

describe("maxSafeFall equals the cushion for a uniform fall", () => {
  const eq = mk("eq", "equity_mf", 2000, 100); // ₹2L value → margin-call limit ₹1,20,000 (60%)

  it("₹82k drawn on a ₹1L margin-call limit → markets can fall 18%", () =>
    expect(maxSafeFall(82000, 100000)).toBeCloseTo(0.18));

  it("proof: ₹96k on ₹1.2L is a 20% cushion; a 20% fall lands exactly on the line, 21% starts a margin call, ₹17,000 over the ₹79,000 limit", () => {
    expect(stress([eq], ["eq"], 96000, { fall: 0 }).cushionAfter).toBeCloseTo(0.2);
    expect(stress([eq], ["eq"], 96000, { fall: 0.2 }).callLimitAfter).toBeCloseTo(96000);
    expect(stress([eq], ["eq"], 96000, { fall: 0.2 }).shortfall).toBeCloseTo(0);
    expect(stress([eq], ["eq"], 96000, { fall: 0.21 }).shortfall).toBeCloseTo(17000);
  });

  it("drawing the full lending limit (₹1L) leaves 1 − 50/60 = 16.7% before a margin call", () =>
    expect(stress([eq], ["eq"], 100000, { fall: 0 }).cushionAfter).toBeCloseTo(1 / 6));

  it("never negative when already in a margin call", () => expect(maxSafeFall(120000, 100000)).toBe(0));
});

describe("stress test", () => {
  const eq = mk("eq", "equity_mf", 2000, 100); // value ₹2L: lend ₹1L (50%), margin call above ₹1.2L (60%)
  const liq = mk("liq", "liquid_mf", 1000, 100); // value ₹1L: lend ₹80k, margin call above ₹85k
  const rel = mk("rel", "share", 100, 2500); // value ₹2.5L: lend ₹1.25L, margin call above ₹1,56,250 (62.5%)

  it("20% fall on all: lending ₹1.8L → ₹1.44L; margin-call ₹2.05L → ₹1.64L; ₹1L drawn → cushion 39.0%", () => {
    const r = stress([eq, liq], ["eq", "liq"], 100000, { fall: 0.2 });
    expect(r.limitBefore).toBe(180000);
    expect(r.limitAfter).toBeCloseTo(144000);
    expect(r.callLimitBefore).toBeCloseTo(205000);
    expect(r.callLimitAfter).toBeCloseTo(164000);
    expect(r.cushionAfter).toBeCloseTo(1 - 100000 / 164000); // 0.3902
    expect(r.shortfall).toBe(0);
    expect(r.tierAfter).toBe("none");
  });

  it("one holding: RELIANCE −30% → ₹2.5L becomes ₹1.75L, lend ₹87,500, margin call ₹1,09,375; others unchanged", () => {
    const r = stress([eq, rel], ["eq", "rel"], 150000, { falls: { rel: 0.3 } });
    const relRow = r.rows.find((x) => x.id === "rel")!;
    const eqRow = r.rows.find((x) => x.id === "eq")!;
    expect(relRow.valueAfter).toBeCloseTo(175000);
    expect(relRow.eligibleAfter).toBeCloseTo(87500);
    expect(eqRow.valueAfter).toBe(eqRow.valueBefore);
    expect(r.limitAfter).toBeCloseTo(187500); // 1,00,000 + 87,500
    expect(r.callLimitAfter).toBeCloseTo(229375); // 1,20,000 + 1,09,375
  });

  it("two falls add up: index fund −10% and RELIANCE −30% → margin-call limit ₹1,08,000 + ₹1,09,375", () => {
    const r = stress([eq, rel], ["eq", "rel"], 220000, { falls: { eq: 0.1, rel: 0.3 } });
    expect(r.limitAfter).toBeCloseTo(177500); // 90,000 + 87,500
    expect(r.callLimitAfter).toBeCloseTo(217375);
    expect(r.shortfall).toBeCloseTo(42500); // 2,20,000 − 1,77,500 (back to the lending limit)
    // Either fall alone would not cause a margin call.
    expect(stress([eq, rel], ["eq", "rel"], 220000, { falls: { eq: 0.1 } }).shortfall).toBe(0);
    expect(stress([eq, rel], ["eq", "rel"], 220000, { falls: { rel: 0.3 } }).shortfall).toBe(0);
  });

  it("the same fall set on every holding equals one market-wide fall", () => {
    const each = stress([eq, liq], ["eq", "liq"], 140000, { falls: { eq: 0.4, liq: 0.4 } });
    expect(each).toEqual(stress([eq, liq], ["eq", "liq"], 140000, { fall: 0.4 }));
  });

  it("40% fall pushes ₹1.4L drawn into a margin call: trigger ₹2.05L → ₹1.23L, limit ₹1.08L, so ₹32,000 short", () => {
    const r = stress([eq, liq], ["eq", "liq"], 140000, { fall: 0.4 });
    expect(r.callLimitAfter).toBeCloseTo(123000);
    expect(r.shortfall).toBeCloseTo(32000);
    expect(r.tierAfter).toBe("margin_call");
  });

  it("an unpledged holding falling doesn't change either limit", () => {
    const r = stress([eq, rel], ["eq"], 50000, { falls: { rel: 0.4 } });
    expect(r.limitAfter).toBe(r.limitBefore);
    expect(r.callLimitAfter).toBe(r.callLimitBefore);
  });
});

describe("margin call", () => {
  // ₹1L equity fund: lending limit ₹50,000 (50%), margin call above ₹60,000 (60%).
  it("₹65,000 owed → in a call, ₹15,000 short: back to the LENDING limit, not just under the trigger", () =>
    expect(marginCall(65000, 60000, 50000)).toEqual({ inCall: true, shortfall: 15000 }));
  it("₹55,000 owed is over the lending limit but under the trigger → no call", () =>
    expect(marginCall(55000, 60000, 50000)).toEqual({ inCall: false, shortfall: 0 }));
  it("exactly at the trigger is not a call", () => expect(marginCall(60000, 60000, 50000).inCall).toBe(false));
  it("once started, dipping just under the trigger doesn't end it: ₹59,000 owed is still ₹9,000 short", () =>
    expect(marginCall(59000, 60000, 50000, true)).toEqual({ inCall: true, shortfall: 9000 }));
  it("once started, it ends at the lending limit", () =>
    expect(marginCall(50000, 60000, 50000, true)).toEqual({ inCall: false, shortfall: 0 }));
  it("the alert stays a margin call until then, even with a positive cushion", () => {
    expect(alertTier(0.17, undefined, true)).toBe("margin_call");
    expect(alertTier(0.17)).toBe("none");
  });
});

describe("7-day cure window", () => {
  it("call on 1 Mar → lender may sell from 8 Mar", () => expect(cureDeadline("2027-03-01")).toBe("2027-03-08"));
  it("on 4 Mar → 4 days left", () => expect(cureDaysLeft("2027-03-01", "2027-03-04")).toBe(4));
  it("after the deadline → 0", () => expect(cureDaysLeft("2027-03-01", "2027-03-10")).toBe(0));
  it("never more than 7, even if today is before the start", () => expect(cureDaysLeft("2027-03-05", "2027-03-01")).toBe(7));
});

describe("a market move by type of holding", () => {
  it("market −10%: equities −10%, REITs −6.5%, liquid and debt funds and futures margin 0%", () => {
    expect(marketMoveFor("equity_mf", -0.1)).toBeCloseTo(-0.1);
    expect(marketMoveFor("share", -0.1)).toBeCloseTo(-0.1);
    expect(marketMoveFor("etf", -0.1)).toBeCloseTo(-0.1);
    expect(marketMoveFor("reit", -0.1)).toBeCloseTo(-0.065);
    for (const k of ["liquid_mf", "debt_mf", "fno"] as const) expect(marketMoveFor(k, -0.1)).toBeCloseTo(0);
  });

  it("a loan on liquid funds only doesn't change when the market falls 50%", () => {
    const liq = mk("liq", "liquid_mf", 100, 1000); // ₹1,00,000 → margin-call limit ₹85,000
    const s = stress([liq], ["liq"], 60000, { falls: marketFalls([liq], 0.5) });
    expect(s.callLimitAfter).toBeCloseTo(85000);
    expect(s.cushionAfter).toBe(s.cushionBefore);
  });
});

describe("ask before a risky withdrawal", () => {
  it.each([
    [0.1, null, true], // red band
    [0.149, 0.05, true],
    [0.25, 0.33, true], // amber, but it wouldn't have survived 2020
    [0.35, 0.33, false],
    [0.25, null, false], // amber and no 2020 prices: no claim, no interruption
  ] as const)("cushion %d, 2020 fall %s → %s", (c, fall, want) => expect(needsRiskConfirm(c, fall)).toBe(want));
});
