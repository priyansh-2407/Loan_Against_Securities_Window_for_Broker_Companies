import { describe, expect, it } from "vitest";
import { mk } from "./fixtures";
import { allocation, holdingGain, portfolioGain } from "./portfolio";
import { upcomingEvents } from "./timeline";

const a = mk("a", "equity_mf", 100, 100, { avgCost: 80 }); // ₹10,000 now, ₹8,000 paid
const b = mk("b", "share", 10, 300, { avgCost: 400 }); // ₹3,000 now, ₹4,000 paid

describe("portfolio gain and split", () => {
  it("₹10,000 − ₹8,000 = +₹2,000 (25%)", () => expect(holdingGain(a)).toEqual({ amount: 2000, pct: 0.25 }));
  it("a loss is negative: −₹1,000 (−25%)", () => expect(holdingGain(b)).toEqual({ amount: -1000, pct: -0.25 }));
  it("together: ₹13,000 − ₹12,000 = +₹1,000 (8.3%)", () => {
    expect(portfolioGain([a, b]).amount).toBe(1000);
    expect(portfolioGain([a, b]).pct).toBeCloseTo(0.0833, 4);
  });
  it("split adds to 100% and skips empty holdings; empty portfolio is safe", () => {
    const s = allocation([a, b, mk("z", "share", 0, 50)]);
    expect(s.map((x) => x.id)).toEqual(["a", "b"]);
    expect(s[0].share + s[1].share).toBeCloseTo(1, 10);
    expect(allocation([])).toEqual([]);
    expect(portfolioGain([])).toEqual({ amount: 0, pct: 0 });
  });
});

describe("upcomingEvents", () => {
  const base = {
    holdings: [mk("r", "reit", 150, 400, { payoutPerUnit: 6 })],
    pledgedIds: ["r"],
    drawn: 10000,
    ledger: [{ date: "2027-01-01", type: "withdraw", amount: 10000 }],
    marginCallStart: null,
    lastDebitDate: "2027-01-01",
  };
  it("interest 1 Feb (31 × ₹2.877 = ₹89.18), then the ₹900 payout on 15 Feb", () =>
    expect(upcomingEvents(base, "2027-01-10")).toEqual([
      { type: "interest", date: "2027-02-01", amount: 89.18 },
      { type: "payout", date: "2027-02-15", amount: 900 },
    ]));
  it("a margin-call deadline comes first when it's soonest", () =>
    expect(upcomingEvents({ ...base, marginCallStart: "2027-01-09" }, "2027-01-10")[0]).toMatchObject({
      type: "deadline",
      date: "2027-01-16",
    }));
  it("nothing owed → nothing upcoming", () => expect(upcomingEvents({ ...base, drawn: 0 }, "2027-01-10")).toEqual([]));
});
