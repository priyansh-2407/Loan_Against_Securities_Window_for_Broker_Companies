/**
 * Funnel and guardrail maths for the Analytics screen (CLAUDE.md §10).
 * A "user" here is a demo session: each "Reset demo" starts a new one.
 */
import { CONFIG } from "@/config/defaults";
import { daysBetween } from "@/lib/engine";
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

/** Everyone who reached any funnel stage: the base for funnel percentages. */
export function funnelBase(events: AnalyticsEvent[]): number {
  return sessionsWith(events, [
    "offer_seen",
    "borrow_tapped",
    "tutorial_completed",
    "tutorial_skipped",
    "otp_confirmed",
    "withdraw_completed",
  ]).size;
}

/** The key ratio: of those who tapped borrow, how many withdrew. */
export function tappedToWithdrew(events: AnalyticsEvent[]): { withdrew: number; tapped: number } {
  const tapped = sessionsWith(events, ["borrow_tapped"]);
  const withdrew = sessionsWith(events, ["withdraw_completed"]);
  return { withdrew: [...tapped].filter((s) => withdrew.has(s)).length, tapped: tapped.size };
}

export const SAFE_DAYS = 90;

/**
 * North star: borrowers with no forced sale within 90 days of their first withdrawal.
 * Days follow the simulated clock. Old events without a date count as inside the window.
 */
export function stayedSafe(events: AnalyticsEvent[]): { safe: number; borrowers: number } {
  const first = new Map<string, AnalyticsEvent>();
  for (const e of events) if (e.name === "withdraw_completed" && !first.has(e.session)) first.set(e.session, e);
  const sold = new Set(
    events
      .filter((e) => {
        const start = first.get(e.session);
        if (e.name !== "forced_sale" || !start) return false;
        return !e.date || !start.date || daysBetween(start.date, e.date) <= SAFE_DAYS;
      })
      .map((e) => e.session),
  );
  return { safe: first.size - sold.size, borrowers: first.size };
}

export interface GroupStats {
  sessions: number;
  withdrew: number;
  answered: number;
  correct: number;
}

/**
 * Guidance impact: tutorial completers vs skippers (key research bet: guidance is the #1 job).
 * Each person counts once, by what they did the FIRST time; replaying the guide changes nothing.
 */
export function guidanceImpact(events: AnalyticsEvent[]): { completed: GroupStats; skipped: GroupStats } {
  const withdrew = sessionsWith(events, ["withdraw_completed"]);
  const group = new Map<string, "completed" | "skipped">();
  const answer = new Map<string, boolean>();
  for (const e of events) {
    if (e.name === "tutorial_completed" && !group.has(e.session)) group.set(e.session, "completed");
    if (e.name === "tutorial_skipped" && !group.has(e.session)) group.set(e.session, "skipped");
    if (e.name === "check_answered" && !answer.has(e.session)) answer.set(e.session, e.props?.correct === true);
  }
  const stats = (which: "completed" | "skipped"): GroupStats => {
    const ids = [...group].filter(([, g]) => g === which).map(([id]) => id);
    return {
      sessions: ids.length,
      withdrew: ids.filter((s) => withdrew.has(s)).length,
      answered: ids.filter((s) => answer.has(s)).length,
      correct: ids.filter((s) => answer.get(s)).length,
    };
  };
  return { completed: stats("completed"), skipped: stats("skipped") };
}

export interface Guardrails {
  borrowers: number;
  /** Average share of the limit in use after each withdrawal (0–1), null if none. */
  avgPctOfLimitDrawn: number | null;
  /** Borrowers whose cushion was seen below 15%, whatever warning level they chose. */
  below15: number;
  /** Of those warned in the app, how many then opened a fix (repay or pledge more). */
  warned: number;
  actedOnWarning: number;
  /** Per 100 borrowers; null with no borrowers. */
  marginCallsPer100: number | null;
  forcedSale: number;
  helpRequests: number;
}

export function guardrails(events: AnalyticsEvent[]): Guardrails {
  const borrowers = sessionsWith(events, ["withdraw_completed"]);
  const draws = events
    .filter((e) => e.name === "withdraw_completed" && typeof e.props?.pctOfLimit === "number")
    .map((e) => e.props!.pctOfLimit as number);
  const low = new Set(
    events
      .filter(
        (e) =>
          e.name === "margin_call" ||
          ((e.name === "withdraw_completed" || e.name === "alert_shown") &&
            typeof e.props?.cushion === "number" &&
            e.props.cushion < CONFIG.alert.amber),
      )
      .map((e) => e.session),
  );
  const warnedAt = new Map<string, number>();
  const acted = new Set<string>();
  events.forEach((e, i) => {
    if (e.name === "alert_shown" && !warnedAt.has(e.session)) warnedAt.set(e.session, i);
    if (e.name === "fix_action" && e.props?.fix !== "see_sale" && warnedAt.has(e.session)) acted.add(e.session);
  });
  const count = (n: EventName) => events.filter((e) => e.name === n).length;
  return {
    borrowers: borrowers.size,
    avgPctOfLimitDrawn: draws.length ? draws.reduce((a, b) => a + b, 0) / draws.length : null,
    below15: [...low].filter((s) => borrowers.has(s)).length,
    warned: warnedAt.size,
    actedOnWarning: acted.size,
    marginCallsPer100: borrowers.size ? (count("margin_call") / borrowers.size) * 100 : null,
    forcedSale: sessionsWith(events, ["forced_sale"]).size,
    helpRequests: count("help_requested"),
  };
}
