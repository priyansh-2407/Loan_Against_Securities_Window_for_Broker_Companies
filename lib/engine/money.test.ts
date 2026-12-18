import { describe, expect, it } from "vitest";
import { addDays, addMonths, daysBetween } from "./dates";
import { formatINR, formatINRShort, formatPct } from "./money";

describe("formatINR (Indian grouping)", () => {
  it.each([
    [125000, "₹1,25,000"],
    [12345678, "₹1,23,45,678"],
    [999, "₹999"],
    [0, "₹0"],
    [-125000, "−₹1,25,000"],
    [-0.2, "₹0"], // tiny negative never shows as "−₹0"
  ])("%d → %s", (n, s) => expect(formatINR(n)).toBe(s));

  it("keeps paise when asked: 863.006 → ₹863.01", () => expect(formatINR(863.006, 2)).toBe("₹863.01"));
});

describe("formatINRShort", () => {
  it.each([
    [50000, "₹50k"],
    [2500, "₹2.5k"],
    [100000, "₹1L"],
    [125000, "₹1.25L"],
    [250000, "₹2.5L"],
    [12000000, "₹1.2Cr"],
    [10000000, "₹1Cr"],
    [999, "₹999"],
    [-250000, "−₹2.5L"],
  ])("%d → %s", (n, s) => expect(formatINRShort(n)).toBe(s));
});

describe("formatPct", () => {
  it("0.18 → 18%", () => expect(formatPct(0.18)).toBe("18%"));
});

describe("dates", () => {
  it("adds days across a month end", () => expect(addDays("2027-02-26", 7)).toBe("2027-03-05"));
  it("counts days between", () => expect(daysBetween("2026-04-18", "2026-12-18")).toBe(244));
  it("clamps month end: 31 Jan + 1 month → 28 Feb", () => expect(addMonths("2027-01-31", 1)).toBe("2027-02-28"));
});
