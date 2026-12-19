import { beforeEach, describe, expect, it, vi } from "vitest";

// The store saves to localStorage; give it an in-memory one.
const mem = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
});
const { useApp } = await import("./store");
const s = () => useApp.getState();
const fund = () => s().holdings.find((h) => h.id === "nifty")!;

/** 1,200 units of one equity fund pledged at ₹100: limit ₹60,000, margin call above ₹72,000. All ₹60,000 drawn. */
beforeEach(() => {
  s().resetDemo();
  useApp.setState({ holdings: s().holdings.map((h) => (h.id === "nifty" ? { ...h, price: 100, units: 1200 } : h)) });
  s().pledge({ nifty: 1200 }, ["nifty"], 60000);
  s().withdraw(60000, 0);
});

describe("a margin call in the app", () => {
  it("starts above the trigger and ends only back within the lending limit", () => {
    s().moveMarket(-0.2); // limit ₹48,000, trigger ₹57,600
    expect(s().loan.marginCallStart).not.toBeNull();
    s().repay(5000); // ₹55,000: under the trigger, still over the limit
    expect(s().loan.marginCallStart).not.toBeNull();
    s().repay(7000); // ₹48,000
    expect(s().loan.marginCallStart).toBeNull();
  });

  it("buying more units doesn't end it; pledging them does", () => {
    s().moveMarket(-0.2);
    s().setUnits("nifty", 1600);
    expect(s().loan.marginCallStart).not.toBeNull();
    s().pledge({ nifty: 1600 }, ["nifty"], 64000); // 1,600 × ₹80 × 50%
    expect(s().loan.marginCallStart).toBeNull();
  });

  it("after 7 days the lender sells pledged units only: ₹12,000 ÷ (₹80 × 50%) = 300 units", () => {
    s().setUnits("nifty", 2000); // 800 of them not pledged
    s().moveMarket(-0.2);
    s().advanceClock(7);
    expect(s().loan.ledger.find((e) => e.type === "forced_sale")).toMatchObject({ units: 300, amount: 24000 });
    expect(fund().units).toBe(1700);
    expect(s().loan.pledgedUnits.nifty).toBe(900);
    expect(s().loan.drawn).toBe(36000); // = 900 × ₹80 × 50%
    expect(s().loan.marginCallStart).toBeNull();
  });

  it("futures margin stays the same when the market moves, and never backs the loan", () => {
    const fut = () => s().holdings.find((h) => h.kind === "fno")!;
    const before = fut().units * fut().price;
    expect(before).toBe(225000);
    s().moveMarket(-0.1);
    expect(fut().units * fut().price).toBe(before);
    expect(s().loan.pledgedUnits[fut().id]).toBeUndefined();
  });

  it("logs where the loan stands after each change, once per change", () => {
    const states = () => s().events.filter((e) => e.session === s().session && e.name === "loan_state");
    expect(states().at(-1)!.props).toEqual({ pctOfLimit: 1, cushion: 0.167, inCall: false }); // ₹60,000 of ₹60,000
    const n = states().length;
    s().syncMarginCall(); // nothing changed
    expect(states()).toHaveLength(n);
    s().repay(30000);
    expect(states().at(-1)!.props).toMatchObject({ pctOfLimit: 0.5, inCall: false });
    s().repay(30000);
    expect(states().at(-1)!.props).toMatchObject({ pctOfLimit: 0 });
  });

  it("the demo market buttons move each type by its own share", () => {
    const price = (id: string) => s().holdings.find((h) => h.id === id)!.price;
    const before = Object.fromEntries(s().holdings.map((h) => [h.id, h.price]));
    s().moveMarket(-0.1);
    expect(price("reliance") / before.reliance).toBeCloseTo(0.9);
    expect(price("embassy") / before.embassy).toBeCloseTo(0.935);
    expect(price("liquid")).toBe(before.liquid);
    s().resetMarket();
    expect(price("embassy")).toBe(before.embassy);
  });

  it("pledged units can't be edited away while money is owed", () => {
    s().setUnits("nifty", 100);
    expect(fund().units).toBe(1200);
  });
});
