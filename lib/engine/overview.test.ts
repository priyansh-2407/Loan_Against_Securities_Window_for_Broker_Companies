import { describe, expect, it } from "vitest";
import { mk } from "./fixtures";
import { allocation, futuresMargin, holdingGain, investments, pledgeSplit, portfolioGain } from "./portfolio";
import { termEnd, termStart, upcomingEvents } from "./timeline";

const a = mk("a", "equity_mf", 100, 100, { avgCost: 80 }); // ₹10,000 now, ₹8,000 paid
const b = mk("b", "share", 10, 300, { avgCost: 400 }); // ₹3,000 now, ₹4,000 paid

describe("portfolio gain and split", () => {
  it("₹10,000 − ₹8,000 = +₹2,000 (25%)", () => expect(holdingGain(a)).toEqual({ amount: 2000, pct: 0.25 }));
  it("a loss is negative: −₹1,000 (−25%)", () => expect(holdingGain(b)).toEqual({ amount: -1000, pct: -0.25 }));
  it("together: ₹13,000 − ₹12,000 = +₹1,000 (8.3%)", () => {
    expect(portfolioGain([a, b]).amount).toBe(1000);
    expect(portfolioGain([a, b]).pct).toBeCloseTo(0.0833, 4);
  });
  it("a futures margin deposit doesn't change the gain %", () =>
    expect(portfolioGain([a, b, mk("f", "fno", 75, 3000)])).toEqual(portfolioGain([a, b])));
  it("futures margin is kept apart: ₹13,000 invested, ₹2,25,000 margin", () => {
    const all = [a, b, mk("f", "fno", 75, 3000)];
    expect(investments(all)).toEqual([a, b]);
    expect(futuresMargin(all)).toBe(225000);
    expect(pledgeSplit(investments(all), { a: 60 })).toEqual({ pledged: 6000, free: 7000, ineligible: 0 });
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

describe("12-month term", () => {
  it("approved 19 Dec 2026 → ends 19 Dec 2027", () => {
    expect(termEnd("2026-12-19", "2026-12-19")).toBe("2027-12-19");
    expect(termEnd("2026-12-19", "2027-12-18")).toBe("2027-12-19");
  });
  it("on the end date it renews for another 12 months", () =>
    expect(termEnd("2026-12-19", "2027-12-19")).toBe("2028-12-19"));
  it("a 29 Feb start comes back to 29 Feb in the next leap year", () => {
    expect(termEnd("2028-02-29", "2028-03-01")).toBe("2029-02-28");
    expect(termEnd("2028-02-29", "2031-03-01")).toBe("2032-02-29");
  });
  it("starts at the first pledge; pledging more doesn't restart it", () => {
    const ledger = [
      { date: "2026-12-19", type: "pledge", amount: 100000 },
      { date: "2027-03-01", type: "pledge", amount: 150000 },
    ];
    expect(termStart(ledger)).toBe("2026-12-19");
    const s = { holdings: [], pledgedIds: [], drawn: 50000, ledger, marginCallStart: null, lastDebitDate: null };
    expect(upcomingEvents(s, "2027-03-02").at(-1)).toEqual({ type: "renewal", date: "2027-12-19", amount: 50000 });
    expect(termStart([])).toBeNull();
  });
});
