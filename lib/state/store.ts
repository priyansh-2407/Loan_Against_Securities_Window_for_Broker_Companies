"use client";
/**
 * App state, persisted to localStorage (no backend). One store, small slices.
 * Loan maths never lives here: actions call lib/engine.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { AnalyticsEvent, EventName } from "@/lib/analytics/events";
import { DEMO_PORTFOLIO, type DemoHolding } from "@/lib/data/portfolio";
import type { CreditBucket, PayoutMode } from "@/lib/engine";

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
});

const freshDemo = () => ({
  tutorial: null,
  checkAnswer: null,
  coachMarksDone: false,
  clock: today(),
  holdings: DEMO_PORTFOLIO.map((h) => ({ ...h })),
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
          return { loan: { ...s.loan, drawn: s.loan.drawn + amount, feePaid: true, ledger } };
        }),
      track: (name, props) =>
        set((s) => ({ events: [...s.events, { name, props, session: s.session, ts: Date.now() }].slice(-2000) })),
      resetDemo: () => set({ ...freshDemo() }),
      clearAnalytics: () => set({ events: [] }),
    }),
    {
      name: "las-demo",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrate manually after mount so server HTML and first client render match.
      skipHydration: true,
      // Persist everything except the runtime "hydrated" flag.
      partialize: (s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== "hydrated")) as Partial<State>,
      onRehydrateStorage: () => () => useApp.setState({ hydrated: true }),
    },
  ),
);
