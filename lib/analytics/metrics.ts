/**
 * Funnel and guardrail maths for the Analytics screen (CLAUDE.md §10).
 * A "user" here is a demo session: each "Reset demo" starts a new one.
 */
import type { AnalyticsEvent, EventName } from "./events";

export const FUNNEL_STAGES = ["offer_seen", "borrow_tapped", "tutorial_done", "otp_confirmed", "withdraw_completed"] as const;
export type FunnelStage = (typeof FUNNEL_STAGES)[number];

function sessionsWith(events: AnalyticsEvent[], names: EventName[]): Set<string> {
  return new Set(events.filter((e) => names.includes(e.name)).map((e) => e.session));
}

/** Distinct sessions reaching each stage. "tutorial_done" counts completed OR skipped. */
export function funnel(events: AnalyticsEvent[]): Record<FunnelStage, number> {
  return {
    offer_seen: sessionsWith(events, ["offer_seen"]).size,
    borrow_tapped: sessionsWith(events, ["borrow_tapped"]).size,
    tutorial_done: sessionsWith(events, ["tutorial_completed", "tutorial_skipped"]).size,
    otp_confirmed: sessionsWith(events, ["otp_confirmed"]).size,
    withdraw_completed: sessionsWith(events, ["withdraw_completed"]).size,
  };
}

export interface GroupStats {
  sessions: number;
  withdrew: number;
  /** Share who withdrew (0–1), null if no sessions. */
  conversion: number | null;
  answered: number;
  correct: number;
  /** Share of check answers that were right (0–1), null if none answered. */
  correctness: number | null;
}

/** Guidance impact: tutorial completers vs skippers (key research bet: guidance is the #1 job). */
export function guidanceImpact(events: AnalyticsEvent[]): { completed: GroupStats; skipped: GroupStats } {
  const withdrew = sessionsWith(events, ["withdraw_completed"]);
  const stats = (group: Set<string>): GroupStats => {
    const answers = events.filter((e) => e.name === "check_answered" && group.has(e.session));
    const w = [...group].filter((s) => withdrew.has(s)).length;
    const correct = answers.filter((e) => e.props?.correct === true).length;
    return {
      sessions: group.size,
      withdrew: w,
      conversion: group.size ? w / group.size : null,
      answered: answers.length,
      correct,
      correctness: answers.length ? correct / answers.length : null,
    };
  };
  return {
    completed: stats(sessionsWith(events, ["tutorial_completed"])),
    skipped: stats(sessionsWith(events, ["tutorial_skipped"])),
  };
}

export interface Guardrails {
  /** Average % of available limit taken per withdrawal (0–1), null if none. */
  avgPctOfLimitDrawn: number | null;
  /** Sessions that saw an amber/red alert (cushion < 15%). */
  sessionsBelow15: number;
  marginCalls: number;
  forcedSales: number;
  helpRequests: number;
}

export function guardrails(events: AnalyticsEvent[]): Guardrails {
  const draws = events
    .filter((e) => e.name === "withdraw_completed" && typeof e.props?.pctOfLimit === "number")
    .map((e) => e.props!.pctOfLimit as number);
  const count = (n: EventName) => events.filter((e) => e.name === n).length;
  return {
    avgPctOfLimitDrawn: draws.length ? draws.reduce((a, b) => a + b, 0) / draws.length : null,
    sessionsBelow15: sessionsWith(events, ["alert_shown"]).size,
    marginCalls: count("margin_call"),
    forcedSales: count("forced_sale"),
    helpRequests: count("help_requested"),
  };
}
