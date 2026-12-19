import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { mk } from "./fixtures";
import { advanceLoan, closeOut, nextPayoutDate, payoutOutlook, quarterlyPayout, type TimelineState } from "./payouts";

// 150 REIT units × ₹6 a quarter = ₹900. Interest at 10.5%: ₹1L → ₹28.767 a day.
const reit = mk("reit", "reit", 150, 400, { payoutPerUnit: 6 });
const fund = mk("fund", "equity_mf", 10000, 100);

const loan = (drawn: number, over: Partial<TimelineState> = {}): TimelineState => ({
  holdings: [reit, fund],
  pledgedIds: ["reit", "fund"],
  sellOrder: ["reit", "fund"],
  drawn,
  ledger: [{ date: "2027-01-01", type: "withdraw", amount: drawn }],
  credit: [],
  payoutMode: "interest",
  marginCallStart: null,
  lastDebitDate: "2027-01-01",
  ...over,
});

describe("payout amounts and dates", () => {
  it("150 units × ₹6 = ₹900; only pledged units count", () => {
    expect(quarterlyPayout([reit, fund], ["reit", "fund"])).toBe(900);
    expect(quarterlyPayout([reit, fund], ["fund"])).toBe(0);
  });
  it("next payout is strictly after today, and rolls over the year", () => {
    expect(nextPayoutDate("2026-12-19")).toBe("2027-02-15");
    expect(nextPayoutDate("2027-02-15")).toBe("2027-05-15");
    expect(nextPayoutDate("2026-11-15")).toBe("2027-02-15");
  });
});

describe("payoutOutlook: how much a payout really helps", () => {
  it("₹1,00,000 loan: ₹900 against ₹2,625 a quarter → 34%, nothing left for the loan", () => {
    const o = payoutOutlook([reit], ["reit"], 100000);
    expect(o.monthlyInterest).toBe(875);
    expect(o.share).toBeCloseTo(0.3429, 4);
    expect(o.leftover).toBe(0);
  });
  it("₹10,000 loan: interest is ₹262.50 a quarter → fully covered, ₹637.50 left", () =>
    expect(payoutOutlook([reit], ["reit"], 10000)).toMatchObject({ share: 1, leftover: 637.5 }));
  it("no loan → 0%, no divide-by-zero", () => expect(payoutOutlook([reit], ["reit"], 0).share).toBe(0));
});

describe("advanceLoan: cover interest", () => {
  const r = advanceLoan(loan(100000), "2027-01-01", "2027-03-01");
  it("1 Feb: 31 days from the bank. 15 Feb: payout. 1 Mar: 28 days, all from credit", () =>
    expect(r.entries).toEqual([
      { date: "2027-02-01", type: "interest", amount: 891.78, fromCredit: 0 },
      { date: "2027-02-15", type: "payout", amount: 900 },
      { date: "2027-03-01", type: "interest", amount: 805.48, fromCredit: 805.48 },
    ]));
  it("₹900 − ₹805.48 = ₹94.52 credit left; the loan itself is unchanged", () => {
    expect(r.credit).toEqual([{ amount: 94.52, date: "2027-02-15" }]);
    expect(r.drawn).toBe(100000);
  });
  it("off → no credit; the payout goes to the bank as usual", () => {
    const off = advanceLoan(loan(100000, { payoutMode: "off" }), "2027-01-01", "2027-03-01");
    expect(off.credit).toEqual([]);
    expect(off.entries.some((e) => e.type === "payout")).toBe(false);
  });
  it("one long skip gives the same result as skipping day by day", () => {
    const start = loan(10000, { payoutMode: "interest_and_principal" });
    const jump = advanceLoan(start, "2027-01-01", "2027-06-10");
    let s = start;
    for (let d = "2027-01-01"; d < "2027-06-10"; d = addDays(d, 1)) {
      const x = advanceLoan(s, d, addDays(d, 1));
      s = { ...s, ...x, ledger: [...s.ledger, ...x.entries] };
    }
    expect({ drawn: s.drawn, credit: s.credit, ledger: s.ledger.slice(1) }).toEqual({
      drawn: jump.drawn,
      credit: jump.credit,
      ledger: jump.entries,
    });
  });
});

describe("advanceLoan: cover interest and reduce loan", () => {
  it("₹900 − ₹80.55 − ₹89.18 − ₹86.30 = ₹643.97 unused after 3 months → goes to the loan", () => {
    const r = advanceLoan(loan(10000, { payoutMode: "interest_and_principal" }), "2027-01-01", "2027-05-15");
    expect(r.entries.at(-1)).toEqual({ date: "2027-05-15", type: "credit_principal", amount: 643.97 });
    expect(r.drawn).toBe(9356.03);
    expect(r.credit).toEqual([{ amount: 900, date: "2027-05-15" }]); // May's payout just arrived
  });
  it("same loan on 'cover interest' keeps the credit and never touches the loan", () => {
    const r = advanceLoan(loan(10000), "2027-01-01", "2027-05-15");
    expect(r.drawn).toBe(10000);
    expect(r.credit[0].amount).toBe(643.97);
  });
  it("credit bigger than the loan closes it: interest settled, the rest refunded", () => {
    // ₹500 loan: ₹887.19 old credit clears it; 14 days' interest ₹2.01;
    // refund = 387.19 + 900 − 2.01 = ₹1,285.18.
    const r = advanceLoan(loan(500, { payoutMode: "interest_and_principal" }), "2027-01-01", "2027-05-15");
    expect(r.drawn).toBe(0);
    expect(r.credit).toEqual([]);
    expect(r.entries.slice(-3)).toEqual([
      { date: "2027-05-15", type: "credit_principal", amount: 500 },
      { date: "2027-05-15", type: "interest", amount: 2.01, fromCredit: 2.01 },
      { date: "2027-05-15", type: "credit_refund", amount: 1285.18 },
    ]);
  });
});

describe("advanceLoan: forced sale and payout on the same day", () => {
  it("units sold that day don't pay out", () => {
    // REIT ₹60,000 pledged alone → lending limit ₹30,000 (call above ₹36,000). Owing ₹50,000 = ₹20,000 short
    // → sell 20,000 ÷ (400 × 50%) = 100 units. 50 units left × ₹6 = ₹300.
    const r = advanceLoan(
      loan(50000, { pledgedIds: ["reit"], sellOrder: ["reit"], marginCallStart: "2027-02-08" }),
      "2027-02-08",
      "2027-02-15",
    );
    expect(r.entries.map((e) => [e.type, e.units ?? e.amount])).toEqual([["forced_sale", 100], ["payout", 300]]);
    expect(r.marginCallStart).toBe(null);
  });
});

describe("closeOut", () => {
  const ledger = [
    { date: "2027-01-01", type: "withdraw", amount: 100000 },
    { date: "2027-01-11", type: "repay", amount: 100000 },
  ];
  it("10 days × ₹28.767 = ₹287.67 from ₹900 credit → ₹612.33 refunded", () =>
    expect(closeOut(ledger, "2027-01-01", "2027-01-11", [{ amount: 900, date: "2027-01-05" }])).toMatchObject({
      due: 287.67,
      fromCredit: 287.67,
      refund: 612.33,
    }));
  it("no credit → interest from the bank, no refund", () =>
    expect(closeOut(ledger, "2027-01-01", "2027-01-11", [])).toMatchObject({ fromCredit: 0, refund: 0 }));
});
