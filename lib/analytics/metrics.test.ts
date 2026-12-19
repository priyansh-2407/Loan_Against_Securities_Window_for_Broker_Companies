import { describe, expect, it } from "vitest";
import type { AnalyticsEvent, EventName } from "./events";
import { funnel, guardrails, guidanceImpact, stayedSafe, tappedToWithdrew } from "./metrics";
import { sampleEvents } from "./sample";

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
  it("completers: 1 person, withdrew, answered right; skippers: 1 person, withdrew, answered wrong", () =>
    expect(guidanceImpact(events)).toEqual({
      completed: { sessions: 1, withdrew: 1, answered: 1, correct: 1 },
      skipped: { sessions: 1, withdrew: 1, answered: 1, correct: 0 },
    }));
  it("replaying the guide doesn't move someone between groups or change their first answer", () => {
    const replay = [...events, ev("s2", "tutorial_completed"), ev("s2", "check_answered", { correct: true })];
    expect(guidanceImpact(replay)).toEqual(guidanceImpact(events));
  });
});

describe("tapped borrow → withdrew", () => {
  it("2 of 2; someone who only saw the offer isn't in the base", () =>
    expect(tappedToWithdrew(events)).toEqual({ withdrew: 2, tapped: 2 }));
});

describe("north star: no forced sale within 90 days of borrowing", () => {
  const at = (date: string, name: EventName, props?: AnalyticsEvent["props"]) => ({ ...ev("a", name, props), date });
  const borrow = at("2026-01-01", "withdraw_completed");
  const ok = (date: string) => at(date, "loan_state", { pctOfLimit: 0.5, cushion: 0.6, inCall: false });

  it("day 89 is too early; day 90 with no sale is safe", () => {
    expect(stayedSafe([borrow, ok("2026-03-31")])).toEqual({ borrowers: 1, safe: 0, judged: 0, tooEarly: 1, openCalls: 0 });
    expect(stayedSafe([borrow, ok("2026-04-01")])).toEqual({ borrowers: 1, safe: 1, judged: 1, tooEarly: 0, openCalls: 0 });
  });
  it("a forced sale counts at once, without waiting 90 days", () =>
    expect(stayedSafe([borrow, at("2026-01-20", "forced_sale")])).toMatchObject({ safe: 0, judged: 1, tooEarly: 0 }));
  it("a sale on day 90 is unsafe; on day 91 it's outside the window", () => {
    expect(stayedSafe([borrow, at("2026-04-01", "forced_sale")]).safe).toBe(0);
    expect(stayedSafe([borrow, at("2026-04-02", "forced_sale")]).safe).toBe(1);
  });
  it("an open margin call is never safe, even after 90 days; once fixed it is", () => {
    const call = at("2026-04-10", "margin_call");
    expect(stayedSafe([borrow, call])).toMatchObject({ safe: 0, judged: 1, openCalls: 1 });
    expect(stayedSafe([borrow, call, ok("2026-04-12")])).toMatchObject({ safe: 1, judged: 1, openCalls: 0 });
  });
  it("old events without dates are too early, not safe; s2's open margin call is flagged", () =>
    expect(stayedSafe(events)).toEqual({ borrowers: 2, safe: 0, judged: 0, tooEarly: 2, openCalls: 1 }));
});

describe("guardrails", () => {
  it("avg % of limit drawn = (40% + 90%) ÷ 2 = 65%", () => expect(guardrails(events).avgPctOfLimitDrawn).toBeCloseTo(0.65));
  it("uses each borrower's latest figure, not every withdrawal: one person at 20% then 60% → 60%", () => {
    const two = [ev("x", "withdraw_completed", { pctOfLimit: 0.2 }), ev("x", "withdraw_completed", { pctOfLimit: 0.6 })];
    expect(guardrails(two).avgPctOfLimitDrawn).toBeCloseTo(0.6);
    // Repaid half: now 30%. Someone else who repaid everything is no longer borrowing.
    const now = [...two, ev("x", "loan_state", { pctOfLimit: 0.3 }), ev("y", "withdraw_completed", { pctOfLimit: 0.9 }), ev("y", "loan_state", { pctOfLimit: 0 })];
    expect(guardrails(now).avgPctOfLimitDrawn).toBeCloseTo(0.3);
  });
  it("1 margin call across 2 borrowers = 50 per 100", () =>
    expect(guardrails(events)).toMatchObject({ borrowers: 2, below15: 1, marginCallsPer100: 50, forcedSale: 0, helpRequests: 1 }));
  it("an alert at a 22% cushion (someone chose 25%) isn't 'below 15%'", () => {
    const g = guardrails([ev("x", "withdraw_completed", { cushion: 0.3 }), ev("x", "alert_shown", { cushion: 0.22 })]);
    expect(g).toMatchObject({ below15: 0, warned: 1 });
  });
  it("acting means repay or pledge after the warning, not just looking at what would be sold", () => {
    const warn = ev("x", "alert_shown", { cushion: 0.1 });
    expect(guardrails([warn, ev("x", "fix_action", { fix: "see_sale" })]).actedOnWarning).toBe(0);
    expect(guardrails([warn, ev("x", "fix_action", { fix: "repay" })]).actedOnWarning).toBe(1);
    expect(guardrails([ev("x", "fix_action", { fix: "repay" }), warn]).actedOnWarning).toBe(0);
  });
  it("no data → null rates, not NaN", () =>
    expect(guardrails([])).toMatchObject({ avgPctOfLimitDrawn: null, marginCallsPer100: null }));
});

describe("made-up sample", () => {
  it("both guide groups behave the same, so the sample can't suggest the guide works", () => {
    const { completed, skipped } = guidanceImpact(sampleEvents());
    expect([completed.sessions, skipped.sessions]).toEqual([20, 10]);
    expect(completed.withdrew / completed.sessions).toBe(skipped.withdrew / skipped.sessions);
    expect(completed.correct / completed.answered).toBe(skipped.correct / skipped.answered);
  });
});
