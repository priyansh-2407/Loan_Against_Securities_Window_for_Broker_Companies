import { describe, expect, it } from "vitest";
import { CONFIG, WARN_LEVELS } from "@/config/defaults";
import { alertTier } from "./risk";

describe("early-warning level chosen in Settings", () => {
  const warnAt = (amber: number) => ({ ...CONFIG, alert: { ...CONFIG.alert, amber } });

  it("a higher level warns earlier: a 20% cushion is quiet at 15% and warns at 25%", () => {
    expect(alertTier(0.2, warnAt(0.15))).toBe("none");
    expect(alertTier(0.2, warnAt(0.25))).toBe("amber");
  });

  it("never changes the red alert or the margin call", () => {
    for (const level of WARN_LEVELS) {
      expect(alertTier(0.04, warnAt(level))).toBe("red");
      expect(alertTier(-0.01, warnAt(level))).toBe("margin_call");
    }
  });

  it("can't be set later than the default", () => {
    expect(Math.min(...WARN_LEVELS)).toBe(CONFIG.alert.amber);
  });
});
