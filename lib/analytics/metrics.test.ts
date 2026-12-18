import { describe, expect, it } from "vitest";
import type { AnalyticsEvent, EventName } from "./events";
import { funnel, guardrails, guidanceImpact } from "./metrics";

const ev = (session: string, name: EventName, props?: AnalyticsEvent["props"]): AnalyticsEvent => ({
  session,
  name,
  ts: 0,
  props,
});

// Three demo sessions:
//  s1: completes tutorial, answers right, pledges, withdraws 40% of limit
//  s2: skips tutorial, answers wrong, pledges, withdraws 90% of limit, gets an alert and a margin call
//  s3: sees the offer only
const events: AnalyticsEvent[] = [
  ev("s1", "offer_seen"),
  ev("s1", "offer_seen"), // repeat views count once
  ev("s1", "borrow_tapped"),
  ev("s1", "tutorial_completed"),
  ev("s1", "check_answered", { correct: true }),
  ev("s1", "otp_confirmed"),
  ev("s1", "withdraw_completed", { pctOfLimit: 0.4 }),
  ev("s2", "offer_seen"),
  ev("s2", "borrow_tapped"),
  ev("s2", "tutorial_skipped"),
  ev("s2", "check_answered", { correct: false }),
  ev("s2", "otp_confirmed"),
  ev("s2", "withdraw_completed", { pctOfLimit: 0.9 }),
  ev("s2", "alert_shown", { tier: "amber" }),
  ev("s2", "margin_call"),
  ev("s2", "help_requested"),
  ev("s3", "offer_seen"),
];

describe("funnel counts distinct sessions per stage", () => {
  it("offer 3 → tapped 2 → tutorial 2 → pledged 2 → withdrew 2", () =>
    expect(funnel(events)).toEqual({
      offer_seen: 3,
      borrow_tapped: 2,
      tutorial_done: 2,
      otp_confirmed: 2,
      withdraw_completed: 2,
    }));

  it("empty log → all zero", () => expect(Object.values(funnel([]))).toEqual([0, 0, 0, 0, 0]));
});

describe("guidance impact: completers vs skippers", () => {
  const g = guidanceImpact(events);
  it("completers: 1 session, 100% converted, 1/1 correct", () => {
    expect(g.completed).toMatchObject({ sessions: 1, withdrew: 1, conversion: 1, correctness: 1 });
  });
  it("skippers: 1 session, 100% converted, 0/1 correct", () => {
    expect(g.skipped).toMatchObject({ sessions: 1, withdrew: 1, conversion: 1, correctness: 0 });
  });
  it("no data → null rates, not NaN", () => {
    expect(guidanceImpact([]).completed.conversion).toBeNull();
    expect(guidanceImpact([]).completed.correctness).toBeNull();
  });
});

describe("guardrails", () => {
  it("avg % of limit drawn = (40% + 90%) ÷ 2 = 65%", () => expect(guardrails(events).avgPctOfLimitDrawn).toBeCloseTo(0.65));
  it("counts alerts, margin calls, forced sales, help", () =>
    expect(guardrails(events)).toMatchObject({ sessionsBelow15: 1, marginCalls: 1, forcedSales: 0, helpRequests: 1 }));
});
