/** Analytics event names (CLAUDE.md F9). Logged locally only. */
export type EventName =
  | "offer_seen"
  | "borrow_tapped"
  | "tutorial_started"
  | "tutorial_completed"
  | "tutorial_skipped"
  | "check_answered"
  | "pledge_started"
  | "otp_confirmed"
  | "withdraw_started"
  | "withdraw_completed"
  /** The "are you sure?" on a risky amount: took the safer amount, or went on. */
  | "risk_confirm"
  /** Where the loan stands now: share of limit used, cushion, and whether a margin call is open. */
  | "loan_state"
  | "alert_shown"
  | "fix_action"
  | "margin_call"
  | "forced_sale"
  | "sell_order_set"
  | "sell_order_changed"
  | "payout_mode_set"
  | "help_requested";

export interface AnalyticsEvent {
  name: EventName;
  /** One demo run. "Reset demo" starts a new session but keeps past events for the funnel. */
  session: string;
  ts: number;
  /** The simulated date (YYYY-MM-DD), so "safe for 90 days" follows the demo clock. Missing on old events. */
  date?: string;
  props?: Record<string, string | number | boolean>;
}
