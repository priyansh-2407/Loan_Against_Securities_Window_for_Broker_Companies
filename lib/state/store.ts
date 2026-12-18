"use client";
/**
 * App state, persisted to localStorage (no backend). One store, small slices.
 * Loan maths never lives here: actions call lib/engine.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { AnalyticsEvent, EventName } from "@/lib/analytics/events";
import { DEMO_PORTFOLIO, type DemoHolding } from "@/lib/data/portfolio";
import { addDays, debitDatesBetween, interestDue, type CreditBucket, type PayoutMode } from "@/lib/engine";

export type Lang = "en" | "hi";
export type CheckAnswer = "fixed" | "dont_know" | "add_or_sell" | "lender_takes_all";

export interface Txn {
  id: string;
  date: string;
  type: "withdraw" | "repay" | "interest" | "fee" | "payout" | "forced_sale" | "pledge";
  amount: number;
  note?: string;
}

export interface LoanState {
  pledgedIds: string[];
  sellOrder: string[];
  drawn: number;
  feePaid: boolean;
  ledger: Txn[];
  credit: CreditBucket[];
  payoutMode: PayoutMode;
  marginCallStart: string | null;
  /** Date interest was last debited (or the first withdrawal), so the next debit knows where to start. */
  lastDebitDate: string | null;
}

interface State {
  hydrated: boolean;
  lang: Lang;
  /** 'completed' | 'skipped' once the first-time guide has been seen. */
  tutorial: "completed" | "skipped" | null;
  checkAnswer: CheckAnswer | null;
  coachMarksDone: boolean;
  /** Simulated "today" (YYYY-MM-DD), so interest and countdowns can be fast-forwarded. */
  clock: string;
  holdings: DemoHolding[];
  /** Demo market move: prices before the first simulated move, so "reset" can restore them. */
  basePrices: Record<string, number> | null;
  /** Cumulative simulated move, e.g. −0.1 after a 10% fall (for display only). */
  marketMove: number;
  loan: LoanState;
  session: string;
  events: AnalyticsEvent[];

  setLang: (lang: Lang) => void;
  finishTutorial: (how: "completed" | "skipped") => void;
  answerCheck: (answer: CheckAnswer) => void;
  setCoachMarksDone: () => void;
  setUnits: (id: string, units: number) => void;
  /** Confirm a pledge (after OTP): records which holdings are pledged and the sell order. */
  pledge: (pledgedIds: string[], sellOrder: string[], limit: number) => void;
  /** Draw money from the limit. The one-time processing fee is charged with the first withdrawal. */
  withdraw: (amount: number, fee: number) => void;
  repay: (amount: number) => void;
  setSellOrder: (order: string[]) => void;
  /** Demo: move every price by `pct` (−0.1 = a 10% fall). */
  moveMarket: (pct: number) => void;
  resetMarket: () => void;
  /** Demo: move the simulated clock forward, debiting interest on each 1st of the month passed. */
  advanceClock: (days: number) => void;
  track: (name: EventName, props?: AnalyticsEvent["props"]) => void;
  /** Clears the demo but keeps past analytics events (new session). */
  resetDemo: () => void;
  clearAnalytics: () => void;
}

const today = () => new Date().toISOString().slice(0, 10);
const newSession = () => Math.random().toString(36).slice(2, 10);

const emptyLoan = (): LoanState => ({
  pledgedIds: [],
  sellOrder: [],
  drawn: 0,
  feePaid: false,
  ledger: [],
  credit: [],
  payoutMode: "off",
  marginCallStart: null,
  lastDebitDate: null,
});

const freshDemo = () => ({
  tutorial: null,
  checkAnswer: null,
  coachMarksDone: false,
  clock: today(),
  holdings: DEMO_PORTFOLIO.map((h) => ({ ...h })),
  basePrices: null,
  marketMove: 0,
  loan: emptyLoan(),
  session: newSession(),
});

export const useApp = create<State>()(
  persist(
    (set, get) => ({
      hydrated: false,
      lang: "en",
      events: [],
      ...freshDemo(),

      setLang: (lang) => set({ lang }),
      finishTutorial: (how) => {
        set({ tutorial: how });
        get().track(how === "completed" ? "tutorial_completed" : "tutorial_skipped");
      },
      answerCheck: (answer) => {
        set({ checkAnswer: answer });
        get().track("check_answered", {
          answer,
          correct: answer === "add_or_sell",
          tutorial: get().tutorial ?? "none",
        });
      },
      setCoachMarksDone: () => set({ coachMarksDone: true }),
      setUnits: (id, units) =>
        set((s) => ({
          holdings: s.holdings.map((h) => (h.id === id ? { ...h, units: Math.max(0, units) } : h)),
        })),
      pledge: (pledgedIds, sellOrder, limit) =>
        set((s) => ({
          coachMarksDone: true,
          loan: {
            ...s.loan,
            pledgedIds,
            sellOrder,
            ledger: [
              ...s.loan.ledger,
              { id: `p${s.loan.ledger.length + 1}`, date: s.clock, type: "pledge", amount: limit },
            ],
          },
        })),
      withdraw: (amount, fee) =>
        set((s) => {
          const n = s.loan.ledger.length;
          const ledger: Txn[] = [
            ...s.loan.ledger,
            { id: `w${n + 1}`, date: s.clock, type: "withdraw", amount },
          ];
          if (!s.loan.feePaid && fee > 0) ledger.push({ id: `f${n + 2}`, date: s.clock, type: "fee", amount: fee });
          return {
            loan: {
              ...s.loan,
              drawn: s.loan.drawn + amount,
              feePaid: true,
              ledger,
              lastDebitDate: s.loan.lastDebitDate ?? s.clock,
            },
          };
        }),
      repay: (amount) =>
        set((s) => {
          const paid = Math.min(amount, s.loan.drawn);
          if (paid <= 0) return {};
          const ledger: Txn[] = [
            ...s.loan.ledger,
            { id: `r${s.loan.ledger.length + 1}`, date: s.clock, type: "repay", amount: paid },
          ];
          return { loan: { ...s.loan, drawn: Math.max(0, s.loan.drawn - paid), ledger } };
        }),
      setSellOrder: (order) => set((s) => ({ loan: { ...s.loan, sellOrder: order } })),
      moveMarket: (pct) =>
        set((s) => ({
          basePrices: s.basePrices ?? Object.fromEntries(s.holdings.map((h) => [h.id, h.price])),
          holdings: s.holdings.map((h) => ({ ...h, price: Math.max(0, h.price * (1 + pct)) })),
          marketMove: (1 + s.marketMove) * (1 + pct) - 1,
        })),
      resetMarket: () =>
        set((s) => ({
          holdings: s.basePrices ? s.holdings.map((h) => ({ ...h, price: s.basePrices![h.id] ?? h.price })) : s.holdings,
          basePrices: null,
          marketMove: 0,
        })),
      advanceClock: (days) =>
        set((s) => {
          const to = addDays(s.clock, days);
          const { loan } = s;
          let since = loan.lastDebitDate;
          const ledger = [...loan.ledger];
          if (since) {
            for (const d of debitDatesBetween(s.clock, to)) {
              const due = interestDue(ledger, since, d);
              if (due > 0) ledger.push({ id: `i${ledger.length + 1}`, date: d, type: "interest", amount: due });
              since = d;
            }
          }
          return { clock: to, loan: { ...loan, ledger, lastDebitDate: since } };
        }),
      track: (name, props) =>
        set((s) => ({ events: [...s.events, { name, props, session: s.session, ts: Date.now() }].slice(-2000) })),
      resetDemo: () => set({ ...freshDemo() }),
      clearAnalytics: () => set({ events: [] }),
    }),
    {
      name: "las-demo",
      version: 2,
      // v1 → v2: interest debits need a start date; use the first withdrawal.
      migrate: (persisted, version) => {
        const st = persisted as Partial<State>;
        if (version < 2 && st.loan) {
          const first = st.loan.ledger.find((e) => e.type === "withdraw");
          st.loan = { ...st.loan, lastDebitDate: st.loan.lastDebitDate ?? first?.date ?? null };
        }
        return st as State;
      },
      storage: createJSONStorage(() => localStorage),
      // Rehydrate manually after mount so server HTML and first client render match.
      skipHydration: true,
      // Persist everything except the runtime "hydrated" flag.
      partialize: (s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== "hydrated")) as Partial<State>,
      onRehydrateStorage: () => () => useApp.setState({ hydrated: true }),
    },
  ),
);
