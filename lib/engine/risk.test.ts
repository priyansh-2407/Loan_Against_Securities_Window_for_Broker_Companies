import { describe, expect, it } from "vitest";
import { mk } from "./fixtures";
import {
  alertTier,
  cureDaysLeft,
  cureDeadline,
  cushion,
  cushionBand,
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

describe("cushionBand (withdraw screen): green ≥25%, amber 10–25%, red <10%", () => {
  it.each([
    [0.5, "green"],
    [0.25, "green"],
    [0.2499, "amber"],
    [0.1, "amber"],
    [0.0999, "red"],
    [-0.1, "red"],
  ] as const)("%d → %s", (c, band) => expect(cushionBand(c)).toBe(band));
});

describe("alertTier (dashboard): amber <15%, red <5%, margin call <0", () => {
  it.each([
    [0.15, "none"],
    [0.1499, "amber"],
    [0.05, "amber"],
    [0.0499, "red"],
    [0, "red"],
    [-0.01, "margin_call"],
  ] as const)("%d → %s", (c, tier) => expect(alertTier(c)).toBe(tier));
});

describe("maxSafeFall equals the cushion for a uniform fall", () => {
  const eq = mk("eq", "equity_mf", 2000, 100); // limit ₹1,00,000

  it("₹82k drawn on ₹1L → markets can fall 18%", () => expect(maxSafeFall(82000, 100000)).toBeCloseTo(0.18));

  it("proof: an 18% fall lands exactly on the limit, 19% creates a ₹1,000 shortfall", () => {
    expect(stress([eq], ["eq"], 82000, { fall: 0.18 }).limitAfter).toBeCloseTo(82000);
    expect(stress([eq], ["eq"], 82000, { fall: 0.18 }).shortfall).toBeCloseTo(0);
    expect(stress([eq], ["eq"], 82000, { fall: 0.19 }).shortfall).toBeCloseTo(1000);
  });

  it("never negative when already in a margin call", () => expect(maxSafeFall(120000, 100000)).toBe(0));
});

describe("stress test", () => {
  const eq = mk("eq", "equity_mf", 2000, 100); // value 2L, eligible 1L
  const liq = mk("liq", "liquid_mf", 1000, 100); // value 1L, eligible 80k
  const rel = mk("rel", "share", 100, 2500); // value 2.5L, eligible 1.25L

  it("20% fall on all: ₹1.8L limit → ₹1.44L; ₹1L drawn → cushion 30.6%", () => {
    const r = stress([eq, liq], ["eq", "liq"], 100000, { fall: 0.2 });
    expect(r.limitBefore).toBe(180000);
    expect(r.limitAfter).toBeCloseTo(144000);
    expect(r.cushionAfter).toBeCloseTo(1 - 100000 / 144000); // 0.3056
    expect(r.shortfall).toBe(0);
    expect(r.tierAfter).toBe("none");
  });

  it("one holding: RELIANCE −30% → ₹2.5L becomes ₹1.75L, eligible ₹87,500; others unchanged", () => {
    const r = stress([eq, rel], ["eq", "rel"], 150000, { fall: 0.3, holdingId: "rel" });
    const relRow = r.rows.find((x) => x.id === "rel")!;
    const eqRow = r.rows.find((x) => x.id === "eq")!;
    expect(relRow.valueAfter).toBeCloseTo(175000);
    expect(relRow.eligibleAfter).toBeCloseTo(87500);
    expect(eqRow.valueAfter).toBe(eqRow.valueBefore);
    expect(r.limitAfter).toBeCloseTo(187500); // 1,00,000 + 87,500
  });

  it("40% fall pushes ₹1.2L drawn on ₹1.8L into a margin call: limit ₹1.08L, shortfall ₹12,000", () => {
    const r = stress([eq, liq], ["eq", "liq"], 120000, { fall: 0.4 });
    expect(r.limitAfter).toBeCloseTo(108000);
    expect(r.shortfall).toBeCloseTo(12000);
    expect(r.tierAfter).toBe("margin_call");
  });

  it("an unpledged holding falling doesn't change the limit", () => {
    const r = stress([eq, rel], ["eq"], 50000, { fall: 0.4, holdingId: "rel" });
    expect(r.limitAfter).toBe(r.limitBefore);
  });
});

describe("margin call", () => {
  it("₹1.2L drawn on ₹1L limit → in call, shortfall ₹20,000", () =>
    expect(marginCall(120000, 100000)).toEqual({ inCall: true, shortfall: 20000 }));
  it("₹90k drawn on ₹1L → no call", () => expect(marginCall(90000, 100000)).toEqual({ inCall: false, shortfall: 0 }));
  it("exactly at the limit is not a call", () => expect(marginCall(100000, 100000).inCall).toBe(false));
});

describe("7-day cure window", () => {
  it("call on 1 Mar → lender may sell from 8 Mar", () => expect(cureDeadline("2027-03-01")).toBe("2027-03-08"));
  it("on 4 Mar → 4 days left", () => expect(cureDaysLeft("2027-03-01", "2027-03-04")).toBe(4));
  it("after the deadline → 0", () => expect(cureDaysLeft("2027-03-01", "2027-03-10")).toBe(0));
});
