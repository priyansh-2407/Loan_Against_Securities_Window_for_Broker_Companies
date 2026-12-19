"use client";
/**
 * App state, persisted to localStorage (no backend). One store, small slices.
 * Loan maths never lives here: actions call lib/engine.
 */
import { useMemo } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { AnalyticsEvent, EventName } from "@/lib/analytics/events";
import { crashFall, safeLevel } from "@/lib/data/crash";
import { DEMO_PORTFOLIO, type DemoHolding } from "@/lib/data/portfolio";
import { CONFIG, type Config } from "@/config/defaults";
import {
  addDays,
  advanceLoan,
  callLimit,
  collateral,
  eligibleLimit,
  cushion,
  marginCall,
  marketMoveFor,
  removeSold,
  closeOut,
  type CreditBucket,
  type PayoutMode,
} from "@/lib/engine";

export type Lang = "en" | "hi";
export type Theme = "light" | "dark" | "system";
export type TextSize = "normal" | "large" | "larger";
export type CheckAnswer = "fixed" | "dont_know" | "add_or_sell" | "lender_takes_all";

export interface Txn {
  id: string;
  date: string;
  type: "withdraw" | "repay" | "interest" | "fee" | "payout" | "forced_sale" | "pledge" | "credit_principal" | "credit_refund";
  amount: number;
  note?: string;
  /** For forced sales: which holding and how many units the lender sold. */
  holdingId?: string;
  units?: number;
  /** For interest: the part paid from payout credit (the rest came from the bank). */
  fromCredit?: number;
}

export interface LoanState {
  pledgedIds: string[];
  /** Units pledged per holding. Units bought later stay free until you pledge them. */
  pledgedUnits: Record<string, number>;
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
  /** False until the language is picked on first launch; Settings can change it later. */
  langChosen: boolean;
  theme: Theme;
  textSize: TextSize;
  /** Early-warning level chosen in Settings: cushion below this shows an alert. */
  warnAt: number;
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
  setPrefs: (p: Partial<Pick<State, "theme" | "textSize" | "warnAt">>) => void;
  finishTutorial: (how: "completed" | "skipped") => void;
  answerCheck: (answer: CheckAnswer) => void;
  setCoachMarksDone: () => void;
  setUnits: (id: string, units: number) => void;
  /** Confirm a pledge (after OTP): records how many units of each holding are pledged, and the sell order. */
  pledge: (units: Record<string, number>, sellOrder: string[], limit: number) => void;
  /** Draw money from the limit. The one-time processing fee is charged with the first withdrawal. */
  withdraw: (amount: number, fee: number) => void;
  repay: (amount: number) => void;
  setSellOrder: (order: string[]) => void;
  /** Demo: move every price by `pct` (−0.1 = a 10% fall). */
  moveMarket: (pct: number) => void;
  resetMarket: () => void;
  /** Demo: move the simulated clock forward, debiting interest on each 1st of the month passed. */
  advanceClock: (days: number) => void;
  /** How REIT/InvIT payouts are used (F7). Credit already collected still goes to interest. */
  setPayoutMode: (mode: PayoutMode) => void;
  /**
   * Start or clear the margin call after anything that moves the loan or the collateral.
   * Starts the 7-day clock the first time the loan goes above the margin-call limit.
   */
  syncMarginCall: () => void;
  track: (name: EventName, props?: AnalyticsEvent["props"]) => void;
  /** Clears the demo but keeps past analytics events (new session). */
  resetDemo: () => void;
  clearAnalytics: () => void;
}

const today = () => new Date().toISOString().slice(0, 10);
const newSession = () => Math.random().toString(36).slice(2, 10);

const emptyLoan = (): LoanState => ({
  pledgedIds: [],
  pledgedUnits: {},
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
  langChosen: false,
  warnAt: CONFIG.alert.amber as number,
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
      theme: "light",
      textSize: "normal",
      events: [],
      ...freshDemo(),

      setLang: (lang) => set({ lang, langChosen: true }),
      setPrefs: (p) => set(p),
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
      setUnits: (id, units) => {
        set((s) => {
          const pledged = s.loan.pledgedUnits[id] ?? 0;
          // Pledged units can't be sold while money is owed, so the demo edit stops there too.
          const next = Math.max(0, units, s.loan.drawn > 0 ? pledged : 0);
          return {
            holdings: s.holdings.map((h) => (h.id === id ? { ...h, units: next } : h)),
            loan: pledged > next ? { ...s.loan, pledgedUnits: { ...s.loan.pledgedUnits, [id]: next } } : s.loan,
          };
        });
        get().syncMarginCall();
      },
      pledge: (units, sellOrder, limit) => {
        set((s) => ({
          coachMarksDone: true,
          loan: {
            ...s.loan,
            pledgedIds: Object.keys(units),
            pledgedUnits: units,
            sellOrder,
            ledger: [
              ...s.loan.ledger,
              { id: `p${s.loan.ledger.length + 1}`, date: s.clock, type: "pledge", amount: limit },
            ],
          },
        }));
        get().syncMarginCall();
      },
      withdraw: (amount, fee) => {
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
        });
        get().syncMarginCall();
      },
      repay: (amount) => {
        set((s) => {
          const paid = Math.min(amount, s.loan.drawn);
          if (paid <= 0) return {};
          const ledger: Txn[] = [
            ...s.loan.ledger,
            { id: `r${s.loan.ledger.length + 1}`, date: s.clock, type: "repay", amount: paid },
          ];
          const drawn = Math.max(0, s.loan.drawn - paid);
          if (drawn > 0) return { loan: { ...s.loan, drawn, ledger } };
          // Fully repaid: settle interest to date (credit first) and refund leftover credit.
          const { entries } = closeOut(ledger, s.loan.lastDebitDate, s.clock, s.loan.credit);
          for (const e of entries) ledger.push({ ...e, id: `c${ledger.length + 1}` });
          return { loan: { ...s.loan, drawn: 0, ledger, credit: [], lastDebitDate: s.clock } };
        });
        get().syncMarginCall();
      },
      setSellOrder: (order) => set((s) => ({ loan: { ...s.loan, sellOrder: order } })),
      moveMarket: (pct) => {
        set((s) => ({
          basePrices: s.basePrices ?? Object.fromEntries(s.holdings.map((h) => [h.id, h.price])),
          // Each type follows its own share of the move: equities all of it, REITs part, liquid funds none.
          holdings: s.holdings.map((h) => ({ ...h, price: Math.max(0, h.price * (1 + marketMoveFor(h.kind, pct))) })),
          marketMove: (1 + s.marketMove) * (1 + pct) - 1,
        }));
        get().syncMarginCall();
      },
      resetMarket: () => {
        set((s) => ({
          holdings: s.basePrices ? s.holdings.map((h) => ({ ...h, price: s.basePrices![h.id] ?? h.price })) : s.holdings,
          basePrices: null,
          marketMove: 0,
        }));
        get().syncMarginCall();
      },
      syncMarginCall: () => {
        const { holdings, loan, clock } = get();
        const backing = collateral(holdings, loan.pledgedUnits);
        // Starts above the margin-call limit; once started, ends only back within the lending limit.
        const { inCall, shortfall } = marginCall(
          loan.drawn,
          callLimit(backing, loan.pledgedIds),
          eligibleLimit(backing, loan.pledgedIds),
          loan.marginCallStart !== null,
        );
        if (inCall && !loan.marginCallStart) {
          set({ loan: { ...loan, marginCallStart: clock } });
          get().track("margin_call", { shortfall: Math.ceil(shortfall), drawn: Math.round(loan.drawn) });
        } else if (!inCall && loan.marginCallStart) {
          set({ loan: { ...loan, marginCallStart: null } });
        }
        // Analytics: where the loan stands after every change, so reports use today's figures.
        const past = get().events.filter((e) => e.session === get().session && e.name === "loan_state").at(-1);
        if (loan.drawn <= 0 && !past) return;
        const limit = eligibleLimit(backing, loan.pledgedIds);
        const round = (n: number) => Math.round(n * 1000) / 1000;
        const now = {
          pctOfLimit: loan.drawn <= 0 ? 0 : limit > 0 ? round(loan.drawn / limit) : 1,
          cushion: round(cushion(loan.drawn, callLimit(backing, loan.pledgedIds))),
          inCall,
        };
        if (past?.date !== clock || JSON.stringify(past.props) !== JSON.stringify(now)) get().track("loan_state", now);
      },
      // Everything that happens as days pass (sale, payouts, interest) is decided by the engine.
      advanceClock: (days) => {
        const s = get();
        const to = addDays(s.clock, days);
        const r = advanceLoan({ ...s.loan, holdings: collateral(s.holdings, s.loan.pledgedUnits) }, s.clock, to);
        const left = removeSold(s.holdings, s.loan.pledgedUnits, r.entries.filter((e) => e.type === "forced_sale"));
        const ledger: Txn[] = [...s.loan.ledger];
        for (const e of r.entries) ledger.push({ ...e, id: `t${ledger.length + 1}` });
        set({
          clock: to,
          holdings: left.holdings,
          loan: {
            ...s.loan,
            pledgedUnits: left.pledgedUnits,
            drawn: r.drawn,
            credit: r.credit,
            marginCallStart: r.marginCallStart,
            lastDebitDate: r.lastDebitDate,
            ledger,
          },
        });
        if (r.sold) get().track("forced_sale", { total: Math.round(r.sold.total), uncovered: Math.round(r.sold.uncovered) });
        get().syncMarginCall();
      },
      setPayoutMode: (mode) => {
        const from = get().loan.payoutMode;
        if (from === mode) return;
        set((s) => ({ loan: { ...s.loan, payoutMode: mode } }));
        get().track("payout_mode_set", { mode, from });
      },
      track: (name, props) =>
        set((s) => ({ events: [...s.events, { name, props, session: s.session, ts: Date.now(), date: s.clock }].slice(-2000) })),
      resetDemo: () => set({ ...freshDemo() }),
      clearAnalytics: () => set({ events: [] }),
    }),
    {
      name: "las-demo",
      version: 5,
      // v1 → v2: interest debits need a start date; use the first withdrawal.
      migrate: (persisted, version) => {
        const st = persisted as Partial<State>;
        if (version < 2 && st.loan) {
          const first = st.loan.ledger.find((e) => e.type === "withdraw");
          st.loan = { ...st.loan, lastDebitDate: st.loan.lastDebitDate ?? first?.date ?? null };
        }
        // v2 → v3: saved holdings didn't carry payouts per unit yet.
        if (version < 3 && st.holdings) {
          st.holdings = st.holdings.map((h) => ({
            ...h,
            payoutPerUnit: h.payoutPerUnit ?? DEMO_PORTFOLIO.find((d) => d.id === h.id)?.payoutPerUnit,
          }));
        }
        // v3 → v4: pledges are now counted in units. Until now every unit of a pledged holding counted.
        if (version < 4 && st.loan) {
          const held = new Map((st.holdings ?? []).map((h) => [h.id, h.units]));
          st.loan = { ...st.loan, pledgedUnits: Object.fromEntries(st.loan.pledgedIds.map((id) => [id, held.get(id) ?? 0])) };
        }
        // v4 → v5: futures now carry their margin deposit, so they count in the portfolio total.
        if (version < 5 && st.holdings) {
          const fut = DEMO_PORTFOLIO.find((d) => d.kind === "fno")!;
          st.holdings = st.holdings.map((h) => (h.id === fut.id ? { ...h, price: fut.price, avgCost: fut.avgCost } : h));
          if (st.basePrices) st.basePrices = { ...st.basePrices, [fut.id]: fut.price };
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

/** Config with the borrower's own early-warning level, and green set for what they've pledged. */
export function useLoanConfig(): Config {
  const warnAt = useApp((s) => s.warnAt);
  const green = safeLevel(useCrashFall());
  return { ...CONFIG, alert: { ...CONFIG.alert, amber: warnAt }, band: { ...CONFIG.band, green } };
}

/** How far what's pledged would have fallen in 2020 (null = we can't say). Survives if cushion ≥ this. */
export function useCrashFall(): number | null {
  const backing = useCollateral();
  return useMemo(() => crashFall(backing), [backing]);
}

/** What backs the loan: each holding with only its pledged units. Use this for every loan number. */
export function useCollateral(): DemoHolding[] {
  const holdings = useApp((s) => s.holdings);
  const pledgedUnits = useApp((s) => s.loan.pledgedUnits);
  return useMemo(() => collateral(holdings, pledgedUnits), [holdings, pledgedUnits]);
}
