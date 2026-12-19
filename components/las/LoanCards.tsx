"use client";
/**
 * Loan dashboard cards (F5). All numbers come from lib/engine; these only lay them out.
 * Research links: 27% understood what a 20% fall does (what-if slider), 60% wanted an
 * early warning and 73% a safety meter (gauge + tiered alerts with one-tap fixes).
 */
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeIndianRupee,
  ChevronDown,
  Coins,
  Lock,
  OctagonAlert,
  Percent,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { useHoldingName } from "@/components/las/Holding";
import { CONFIG } from "@/config/defaults";
import { DEMO_BANK } from "@/lib/data/portfolio";
import {
  accrue,
  balanceHistory,
  creditTotal,
  nextPayoutDate,
  payoutHoldings,
  callLimit,
  daysBetween,
  cushion,
  cushionBand,
  eligibleLimit,
  formatINR,
  formatINRShort,
  formatPct,
  loanToValue,
  pledgedValue,
  stress,
  type AlertTier,
  type Band,
} from "@/lib/engine";
import { useFormatDate, useT, type Key } from "@/lib/i18n";
import { MAX_FALL } from "@/components/las/SafetyMeter";
import { useApp, useLoanConfig, type Txn } from "@/lib/state/store";

const TONE: Record<Band, { text: string; tint: string; stroke: string; Icon: typeof ShieldCheck }> = {
  green: { text: "text-safe", tint: "bg-safe-tint", stroke: "var(--safe)", Icon: ShieldCheck },
  amber: { text: "text-watch", tint: "bg-watch-tint", stroke: "var(--watch)", Icon: TriangleAlert },
  red: { text: "text-risk", tint: "bg-risk-tint", stroke: "var(--risk)", Icon: OctagonAlert },
};

/** Tiered alert: what happened, what it means in ₹, and the fixes. Nothing at "none". */
export function AlertCard({
  tier,
  drawn,
  callLim,
  daysLeft,
  repay,
  children,
}: {
  tier: AlertTier;
  drawn: number;
  /** Margin-call limit: the alert copy names it ("a margin call starts above ₹X"). */
  callLim: number;
  /** Days left in the cure window, shown on a margin call. */
  daysLeft?: number;
  repay: number;
  children: React.ReactNode;
}) {
  const t = useT();
  if (tier === "none") return null;
  const c = cushion(drawn, callLim);
  const pct = formatPct(Math.max(0, c));
  const isCall = tier === "margin_call";
  // Colour follows the same cushion band as the gauge (the copy follows the alert tier),
  // so a 7% cushion never shows an amber alert above a red gauge.
  const amber = cushionBand(c) !== "red";
  const Icon = amber ? TriangleAlert : OctagonAlert;
  const tone = amber ? "border-watch/30 bg-watch-tint" : "border-risk/30 bg-risk-tint";
  const ink = amber ? "text-watch" : "text-risk";
  const vars = {
    pct,
    call: formatINR(callLim),
    repay: formatINR(repay),
    drawn: formatINR(drawn),
    shortfall: formatINR(Math.max(0, Math.ceil(drawn - callLim))),
  };
  const key = isCall ? "call" : tier;
  return (
    <section role="alert" className={`enter rounded-2xl border p-4 ${tone}`}>
      <h2 className={`flex items-start gap-2 text-[1.0625rem] font-semibold ${ink}`}>
        <Icon aria-hidden size={20} className="mt-0.5 shrink-0" />
        <span>
          {t(`alert.${key}.title` as Key, vars)}
          {isCall && daysLeft !== undefined && (
            <span className="tabular ml-1.5 whitespace-nowrap rounded-full bg-risk px-2 py-0.5 align-middle text-[0.8125rem] font-semibold text-on-risk">
              {daysLeft === 0 ? t("alert.call.leftZero") : daysLeft === 1 ? t("alert.call.leftOne") : t("alert.call.left", { n: daysLeft })}
            </span>
          )}
        </span>
      </h2>
      <p className="mt-1.5 text-[0.9375rem] leading-snug text-ink">{t(`alert.${key}.body` as Key, vars)}</p>
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

/**
 * "What if markets fall X%?" in detail: stress everything or one holding, and see limit, cushion,
 * LTV, shortfall and each holding. Folded by default; the fall is shared with the safety meter.
 */
export function WhatIf({
  fallPct,
  onFall: setFallPct,
  onSeeSale,
}: {
  fallPct: number;
  onFall: (pct: number) => void;
  onSeeSale: (fall: number, holdingId?: string) => void;
}) {
  const t = useT();
  const name = useHoldingName();
  const holdings = useApp((s) => s.holdings);
  const loan = useApp((s) => s.loan);
  const cfg = useLoanConfig();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<string | undefined>(undefined);
  const pledged = holdings.filter((h) => loan.pledgedIds.includes(h.id));
  const fall = fallPct / 100;
  const s = stress(holdings, loan.pledgedIds, loan.drawn, { fall, holdingId: target }, cfg);
  const band = cushionBand(s.cushionAfter);
  const valueAfter = pledgedValue(s.holdingsAfter, loan.pledgedIds);
  const ltvAfter = loanToValue(loan.drawn, valueAfter);
  // Margin-call line as a share of value (weighted margin-call LTV of what's pledged).
  const ltvMax = valueAfter > 0 ? s.callLimitAfter / valueAfter : 0;
  const verdict =
    s.tierAfter === "margin_call"
      ? t("whatif.call", { amount: formatINR(s.shortfall) })
      : t(`whatif.${s.tierAfter === "none" ? "ok" : s.tierAfter}` as Key, { warn: formatPct(cfg.alert.amber) });
  // Box colour follows the cushion band shown in the stat above, so the two never disagree.
  const tone = TONE[band];

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            if (!open && fallPct === 0) setFallPct(20); // open on something worth seeing
            setOpen(!open);
          }}
          className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-[1.0625rem] font-semibold"
        >
          {t("whatif.title")}
          <ChevronDown aria-hidden size={20} className={`shrink-0 text-ink-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        </button>
      </h2>
      <p className="text-[0.875rem] text-ink-muted">{t(open ? "whatif.body" : "whatif.closed")}</p>
      {open && (
        <div>

      <label className="mt-4 flex flex-col gap-1">
        <span className="flex items-baseline justify-between">
          <span className="text-[0.9375rem] font-medium">{t("whatif.fall")}</span>
          <span className="tabular text-[1.375rem] font-semibold">{fallPct}%</span>
        </span>
        <input
          type="range"
          min={0}
          max={MAX_FALL}
          step={1}
          value={fallPct}
          onChange={(e) => setFallPct(Number(e.target.value))}
          aria-valuetext={`${fallPct}%`}
          data-vaul-no-drag
          className="range h-11 w-full"
        />
        <span className="tabular flex justify-between text-[0.8125rem] text-ink-muted">
          <span>0%</span>
          <span>{MAX_FALL}%</span>
        </span>
      </label>

      <fieldset className="mt-3 min-w-0">
        <legend className="mb-2 text-[0.875rem] font-medium text-ink-muted">{t("whatif.which")}</legend>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {[undefined, ...pledged.map((h) => h.id)].map((id) => {
            const h = pledged.find((x) => x.id === id);
            const active = target === id;
            return (
              <button
                key={id ?? "all"}
                type="button"
                aria-pressed={active}
                onClick={() => setTarget(id)}
                className={`pressable min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-[0.875rem] font-medium ${
                  active ? "border-primary bg-primary text-on-primary" : "border-border bg-card text-ink"
                }`}
              >
                {h ? h.short : t("whatif.all")}
              </button>
            );
          })}
        </div>
      </fieldset>

      <dl className="mt-4 grid grid-cols-2 gap-2">
        <Stat k={t("whatif.limit")} v={formatINRShort(s.limitAfter)} sub={t("whatif.was", { amount: formatINRShort(s.limitBefore) })} />
        <Stat
          k={t("whatif.cushion")}
          v={formatPct(Math.max(0, s.cushionAfter))}
          sub={t(`wd.band.${band}` as Key)}
          tone={TONE[band].text}
        />
        <Stat
          k={t("whatif.ltv")}
          v={formatPct(ltvAfter)}
          sub={t("whatif.ltvMax", { max: formatPct(ltvMax) })}
        />
        <Stat
          k={t("whatif.short")}
          v={s.shortfall > 0 ? formatINR(s.shortfall) : t("whatif.none")}
          tone={s.shortfall > 0 ? "text-risk" : undefined}
        />
      </dl>
      <p className={`mt-3 rounded-xl px-3 py-2.5 text-[0.9375rem] font-medium ${tone.tint} ${tone.text}`}>{verdict}</p>

      <h3 className="mt-4 text-[0.875rem] font-medium text-ink-muted">{t("whatif.byHolding")}</h3>
      <ul className="mt-1 divide-y divide-border">
        {pledged.map((h) => {
          const row = s.rows.find((r) => r.id === h.id)!;
          const hit = row.valueAfter < row.valueBefore;
          return (
            <li key={h.id} className="flex items-start justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className={`line-clamp-2 text-[0.9375rem] ${hit ? "font-medium" : ""}`}>{name(h)}</span>
                <span className="tabular block text-[0.8125rem] text-ink-muted">
                  {t("whatif.canBorrow", { amount: formatINR(row.eligibleAfter) })}
                </span>
              </span>
              <span className="tabular shrink-0 text-right text-[0.9375rem]">
                {formatINR(row.valueAfter)}
                {hit && <span className="block text-[0.8125rem] text-risk">−{formatINR(row.valueBefore - row.valueAfter)}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[0.8125rem] text-ink-muted">{t("whatif.stockNote")}</p>
      <button
        type="button"
        onClick={() => onSeeSale(fall, target)}
        className="pressable mt-3 min-h-11 w-full rounded-full border border-primary text-[0.9375rem] font-medium text-primary active:bg-primary-tint"
      >
        {t("fix.sale")}
      </button>
        </div>
      )}
    </section>
  );
}

function Stat({ k, v, sub, tone }: { k: string; v: string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-surface-muted/60 px-3 py-2.5">
      <dt className="text-[0.8125rem] text-ink-muted">{k}</dt>
      <dd className={`tabular text-[1.25rem] font-semibold leading-tight ${tone ?? ""}`}>{v}</dd>
      {sub && <dd className="tabular text-[0.8125rem] text-ink-muted">{sub}</dd>}
    </div>
  );
}

/** Interest so far this month, next debit date and amount, rate. */
export function InterestCard() {
  const t = useT();
  const loan = useApp((s) => s.loan);
  const clock = useApp((s) => s.clock);
  if (loan.drawn <= 0 && !loan.ledger.some((e) => e.type === "withdraw")) return null;
  const since = loan.lastDebitDate ?? clock;
  const history = balanceHistory(loan.ledger);
  const sofar = accrue(history, since, clock);
  const rows: [string, string][] = [
    [t("int.sofar"), formatINR(sofar)],
    [t("int.rate"), t("int.rateValue", { rate: formatPct(CONFIG.annualRate, 1) })],
    [
      t("int.from"),
      creditTotal(loan.credit) > 0
        ? t("int.fromCredit", { amount: formatINR(creditTotal(loan.credit)), bank: DEMO_BANK.name })
        : `${DEMO_BANK.name} ${DEMO_BANK.masked}`,
    ],
  ];
  return (
    <section className="rounded-2xl border border-border bg-card">
      <h2 className="px-4 pt-4 text-[1.0625rem] font-semibold">{t("int.title")}</h2>
      <dl className="divide-y divide-border px-4 pb-1">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-start justify-between gap-4 py-3">
            <dt className="shrink-0 text-[0.9375rem] text-ink-muted">{k}</dt>
            <dd className="tabular text-balance text-right text-[0.9375rem] font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Current sell order, read-only, with a "Change" action. */
export function SellOrderCard({ onEdit }: { onEdit: () => void }) {
  const t = useT();
  const name = useHoldingName();
  const holdings = useApp((s) => s.holdings);
  const order = useApp((s) => s.loan.sellOrder);
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[1.0625rem] font-semibold">{t("order.title")}</h2>
        <button
          type="button"
          onClick={onEdit}
          className="pressable -mr-2 min-h-11 rounded-full px-3 text-[0.9375rem] font-medium text-primary active:bg-primary-tint"
        >
          {t("order.edit")}
        </button>
      </div>
      <p className="text-[0.875rem] text-ink-muted">{t("order.body")}</p>
      <ol className="mt-3 flex flex-col gap-2">
        {order.map((id, i) => {
          const h = holdings.find((x) => x.id === id);
          return h ? (
            <li key={id} className="flex items-center gap-2.5 text-[0.9375rem]">
              <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-primary-tint text-[0.8125rem] font-semibold text-primary">
                {i + 1}
              </span>
              <span className="min-w-0 truncate">{name(h)}</span>
            </li>
          ) : null;
        })}
      </ol>
    </section>
  );
}

const TXN_ICON: Record<Txn["type"], typeof Lock> = {
  withdraw: ArrowUpRight,
  repay: ArrowDownLeft,
  interest: Percent,
  fee: BadgeIndianRupee,
  pledge: Lock,
  forced_sale: OctagonAlert,
  payout: Coins,
  credit_principal: ArrowDownLeft,
  credit_refund: Coins,
};

/** Transaction history, newest first. */
export function History() {
  const t = useT();
  const fmt = useFormatDate();
  const name = useHoldingName();
  const holdings = useApp((s) => s.holdings);
  const ledger = useApp((s) => s.loan.ledger);
  if (ledger.length === 0) return null;
  const rows = [...ledger].reverse();
  return (
    <section className="rounded-2xl border border-border bg-card">
      <h2 className="px-4 pt-4 text-[1.0625rem] font-semibold">{t("hist.title")}</h2>
      <ul className="divide-y divide-border px-4 pb-1">
        {rows.map((e) => {
          const Icon = TXN_ICON[e.type];
          const sign = e.type === "withdraw" ? "+" : ["repay", "forced_sale", "credit_principal"].includes(e.type) ? "−" : "";
          return (
            <li key={e.id} className="flex items-center gap-3 py-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-muted text-ink-muted">
                <Icon aria-hidden size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.9375rem]">{t(`hist.${e.type}` as Key)}</span>
                {/* Interest helped by payouts: show both sources, so no number is hidden. */}
                {e.type === "interest" && (
                  <span className="tabular block text-[0.8125rem] text-ink-muted">
                    {!e.fromCredit
                      ? t("hist.fromBank")
                      : e.amount - e.fromCredit < 0.005
                        ? t("hist.fromCredit")
                        : t("hist.split", { credit: formatINR(e.fromCredit, 2), bank: formatINR(e.amount - e.fromCredit, 2) })}
                  </span>
                )}
                {e.type === "forced_sale" && e.holdingId && (
                  <span className="block text-[0.8125rem] text-ink-muted">
                    {t("hist.soldNote", {
                      name: (() => {
                        const h = holdings.find((x) => x.id === e.holdingId);
                        return h ? name(h) : e.holdingId;
                      })(),
                      units: (e.units ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 3 }),
                    })}
                  </span>
                )}
                <span className="block text-[0.8125rem] text-ink-muted">{fmt(e.date)}</span>
              </span>
              <span className="tabular shrink-0 text-[0.9375rem] font-medium">
                {e.type === "pledge" ? formatINR(e.amount) : `${sign}${formatINR(e.amount, e.type === "interest" ? 2 : 0)}`}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Clearly labelled demo controls: move the market, move time. */
export function DemoControls() {
  const t = useT();
  const fmt = useFormatDate();
  const clock = useApp((s) => s.clock);
  const move = useApp((s) => s.marketMove);
  const moveMarket = useApp((s) => s.moveMarket);
  const resetMarket = useApp((s) => s.resetMarket);
  const advanceClock = useApp((s) => s.advanceClock);
  const hasPayer = useApp((s) => s.loan.drawn > 0 && payoutHoldings(s.holdings, s.loan.pledgedIds).length > 0);
  const btn =
    "pressable min-h-11 rounded-full border border-border bg-card px-3.5 text-[0.875rem] font-medium text-ink active:bg-surface-muted";
  return (
    <section className="rounded-2xl border border-dashed border-ink-muted/40 bg-surface-muted/50 p-4">
      <h2 className="text-[0.9375rem] font-semibold">{t("demo.title")}</h2>
      <p className="text-[0.8125rem] text-ink-muted">{t("demo.body")}</p>
      <p className="tabular mt-1 text-[0.8125rem] text-ink-muted">
        {t("demo.state", { date: fmt(clock), pct: `${move > 0 ? "+" : move < 0 ? "−" : ""}${formatPct(Math.abs(move), 1)}` })}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={() => moveMarket(-0.05)}>
          {t("demo.fall5")}
        </button>
        <button type="button" className={btn} onClick={() => moveMarket(-0.1)}>
          {t("demo.fall10")}
        </button>
        <button type="button" className={btn} onClick={() => moveMarket(0.05)}>
          {t("demo.rise5")}
        </button>
        {move !== 0 && (
          <button type="button" className={btn} onClick={resetMarket}>
            {t("demo.reset")}
          </button>
        )}
        <button type="button" className={btn} onClick={() => advanceClock(1)}>
          {t("demo.skip1")}
        </button>
        <button type="button" className={btn} onClick={() => advanceClock(30)}>
          {t("demo.skip")}
        </button>
        {hasPayer && (
          <button type="button" className={btn} onClick={() => advanceClock(daysBetween(clock, nextPayoutDate(clock)))}>
            {t("demo.skipPayout")}
          </button>
        )}
      </div>
    </section>
  );
}

/** Limit and available, for the summary card. */
export function useLoanNumbers() {
  const holdings = useApp((s) => s.holdings);
  const loan = useApp((s) => s.loan);
  const limit = eligibleLimit(holdings, loan.pledgedIds);
  const callLim = callLimit(holdings, loan.pledgedIds);
  return { limit, callLim, drawn: loan.drawn, available: Math.max(0, limit - loan.drawn) };
}

/** After a forced sale: say plainly what the lender sold and when (shown for 30 days). */
export function SoldNotice() {
  const t = useT();
  const fmt = useFormatDate();
  const ledger = useApp((s) => s.loan.ledger);
  const clock = useApp((s) => s.clock);
  const sales = ledger.filter((e) => e.type === "forced_sale");
  if (sales.length === 0) return null;
  const last = sales.reduce((a, b) => (b.date > a ? b.date : a), sales[0].date);
  if (daysBetween(last, clock) > 30) return null;
  const total = sales.filter((e) => e.date === last).reduce((a, e) => a + e.amount, 0);
  return (
    <section role="status" className="rounded-2xl border border-border bg-surface-muted p-4 text-[0.9375rem] leading-snug">
      {t("dash.sold", { total: formatINR(total), date: fmt(last) })}
    </section>
  );
}
