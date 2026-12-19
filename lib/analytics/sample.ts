/**
 * MADE-UP sample events, only to show how the Analytics screen looks with more users.
 * Not research, not results, and never to be quoted. Guide completers and skippers are given the
 * SAME behaviour on purpose: we have no evidence yet that the guide changes anything.
 */
import type { AnalyticsEvent, EventName } from "./events";

export function sampleEvents(): AnalyticsEvent[] {
  const out: AnalyticsEvent[] = [];
  for (let i = 0; i < 100; i++) {
    const log = (name: EventName, props?: AnalyticsEvent["props"], date = "2026-01-05") =>
      out.push({ name, props, session: `sample${i}`, ts: 0, date });
    log("offer_seen");
    if (i >= 40) continue; // 40 of 100 tap borrow
    log("borrow_tapped");
    if (i >= 30) continue; // 30 finish or skip the guide
    log(i % 3 === 2 ? "tutorial_skipped" : "tutorial_completed"); // 20 complete, 10 skip
    const turn = Math.floor(i / 3); // 0…9 within each group, so both groups behave alike
    log("check_answered", { correct: turn % 2 === 0 });
    if (turn === 9) log("help_requested");
    if (turn >= 6) continue; // 18 pledge
    log("otp_confirmed");
    if (turn >= 5) continue; // 15 withdraw
    const pct = [0.3, 0.45, 0.5, 0.65, 0.95][turn];
    log("withdraw_completed", { pctOfLimit: pct, cushion: 1 - pct * 0.83 });
    // Where each loan stands at the end: three past 90 days, one only 45 days in, one in trouble.
    if (turn < 3) log("loan_state", { pctOfLimit: pct, cushion: 1 - pct * 0.83, inCall: false }, "2026-04-20");
    if (turn === 3) log("loan_state", { pctOfLimit: pct, cushion: 1 - pct * 0.83, inCall: false }, "2026-02-19");
    if (turn === 4) {
      log("alert_shown", { cushion: 0.12 }, "2026-02-02");
      if (i % 3 === 0) {
        log("fix_action", { fix: "repay" }, "2026-02-02");
        log("loan_state", { pctOfLimit: 0.7, cushion: 0.42, inCall: false }, "2026-04-20");
      } else {
        log("margin_call", {}, "2026-02-10");
        log("loan_state", { pctOfLimit: 1.2, cushion: -0.02, inCall: true }, "2026-02-10");
      }
      if (i % 3 === 1) {
        log("forced_sale", {}, "2026-02-17");
        log("loan_state", { pctOfLimit: 1, cushion: 0.17, inCall: false }, "2026-02-17");
      }
    }
  }
  return out;
}
