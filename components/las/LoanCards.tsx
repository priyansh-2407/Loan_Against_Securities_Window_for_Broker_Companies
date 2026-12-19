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
import { CONFIG, MARKET_SHARE } from "@/config/defaults";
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
  formatPct,
  loanToValue,
  marginCall,
  marketFalls,
  pledgedValue,
  stress,
  type AlertTier,
  type Band,
  type Holding,
  formatLimit,
  formatLimitShort,
  roundShort,
  formatShortfall,
} from "@/lib/engine";
import { useFormatDate, useT, type Key } from "@/lib/i18n";
import { useApp, useCollateral, useLoanConfig, type Txn } from "@/lib/state/store";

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
  limit,
  shortfall,
  daysLeft,
  repay,
  children,
}: {
  tier: AlertTier;
  drawn: number;
  /** Margin-call limit: the alert copy names it ("a margin call starts above ₹X"). */
  callLim: number;
  /** Lending limit and shortfall: a margin call ends when the loan is back within the limit. */
  limit: number;
  shortfall: number;
  /** Days left in the cure window, shown on a margin call. */
  daysLeft?: number;
  repay: number;
  children: React.ReactNode;
}) {
  const t = useT();
  const cfg = useLoanConfig();
  if (tier === "none") return null;
  const c = cushion(drawn, callLim);
  const pct = formatPct(Math.max(0, c));
  const isCall = tier === "margin_call";
  // Colour follows the same cushion band as the gauge (the copy follows the alert tier),
  // so the alert and the gauge always match.
  const amber = !isCall && cushionBand(c, cfg) !== "red";
  const Icon = amber ? TriangleAlert : OctagonAlert;
  const tone = amber ? "border-watch/30 bg-watch-tint" : "border-risk/30 bg-risk-tint";
  const ink = amber ? "text-watch" : "text-risk";
  const vars = {
    pct,
    fall: c < 0.005 ? "<1%" : formatPct(c),
    repay: formatINR(repay),
    target: formatPct(cfg.band.green),
    drawn: formatINR(drawn),
    limit: formatLimit(limit),
    shortfall: formatShortfall(shortfall),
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

/** The sliders stop at 60%: about the Nifty's worst fall, in 2008. */
const MAX_FALL = 60;

/** Holdings are grouped by type, so the card stays short however many are pledged. */
const FALL_GROUPS: { key: Key; kinds: Holding["kind"][] }[] = [
  { key: "group.mf", kinds: ["equity_mf", "debt_mf", "liquid_mf"] },
  { key: "group.share", kinds: ["share"] },
  { key: "group.etf", kinds: ["etf"] },
  { key: "group.reit", kinds: ["reit", "invit"] },
];
const GROUPED = FALL_GROUPS.flatMap((g) => g.kinds);

/**
 * "What if markets fall?" A drop-down: closed, it shows the answer for the current falls.
 * Open, one slider moves everything, and each type of investment opens (one at a time) to set its
 * own fall or one per holding. Falls are kept when you switch groups, and they add up.
 */
export function WhatIf({ onSeeSale }: { onSeeSale: (falls: Record<string, number>) => void }) {
  const t = useT();
  const name = useHoldingName();
  const holdings = useCollateral();
  const loan = useApp((s) => s.loan);
  const cfg = useLoanConfig();
  const pledged = holdings.filter((h) => loan.pledgedIds.includes(h.id));
  /** What each holding falls (whole %) when the share market falls by `pct`: liquid funds stay put. */
  const fromMarket = (pct: number) => Object.fromEntries(Object.entries(marketFalls(pledged, pct)).map(([id, v]) => [id, Math.round(v)]));
  // Whole percents per holding id. Starts at a 20% market fall (the research question).
  const [pcts, setPcts] = useState<Record<string, number>>(() => fromMarket(20));
  // The market fall behind those numbers, until a group or holding is set by hand.
  const [market, setMarket] = useState<number | null>(20);
  const pctOf = (id: string) => pcts[id] ?? 0;
  const falls = Object.fromEntries(pledged.map((h) => [h.id, pctOf(h.id) / 100]));
  const setMany = (hs: Holding[], pct: number) => {
    setMarket(null);
    setPcts((p) => ({ ...p, ...Object.fromEntries(hs.map((h) => [h.id, pct])) }));
  };
  const setAll = (pct: number) => {
    setMarket(pct);
    setPcts(fromMarket(pct));
  };
  /** "All in this group" leaves funds that don't follow the share market alone, unless that's all there is. */
  const movers = (hs: Holding[]) => {
    const m = hs.filter((h) => MARKET_SHARE[h.kind] > 0);
    return m.length > 0 ? m : hs;
  };
  const [open, setOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<Key | null>(null);

  const s = stress(holdings, loan.pledgedIds, loan.drawn, { falls }, cfg, loan.marginCallStart !== null);
  const band = cushionBand(s.cushionAfter, cfg);
  const valueAfter = pledgedValue(s.holdingsAfter, loan.pledgedIds);
  const ltvAfter = loanToValue(loan.drawn, valueAfter);
  // Margin-call line as a share of value (weighted margin-call LTV of what's pledged).
  const ltvMax = valueAfter > 0 ? s.callLimitAfter / valueAfter : 0;
  /** One fall for a set of holdings: the shared %, or the overall fall in their value when they differ. */
  const fallOf = (hs: Holding[]) => {
    if (hs.every((h) => pctOf(h.id) === pctOf(hs[0].id))) return { pct: pctOf(hs[0]?.id), mixed: false };
    const rows = s.rows.filter((r) => hs.some((h) => h.id === r.id));
    const before = rows.reduce((sum, r) => sum + r.valueBefore, 0);
    const after = rows.reduce((sum, r) => sum + r.valueAfter, 0);
    return { pct: before > 0 ? Math.round((1 - after / before) * 100) : 0, mixed: true };
  };
  const fallText = (hs: Holding[]) => {
    const f = fallOf(hs);
    return f.mixed ? t("whatif.mixed", { pct: `${f.pct}%` }) : f.pct > 0 ? `−${f.pct}%` : "0%";
  };
  const groups = [
    ...FALL_GROUPS.map((g) => ({ key: g.key, items: pledged.filter((h) => g.kinds.includes(h.kind)) })),
    { key: "group.other" as Key, items: pledged.filter((h) => !GROUPED.includes(h.kind)) },
  ].filter((g) => g.items.length > 0);
  const anyFall = pledged.some((h) => pctOf(h.id) > 0);
  const verdict =
    s.tierAfter === "margin_call"
      ? t("whatif.call", { amount: formatShortfall(s.shortfall) })
      : t(`whatif.${s.tierAfter !== "none" ? s.tierAfter : band === "green" ? "ok" : "thin"}` as Key, { warn: formatPct(cfg.alert.amber), red: formatPct(cfg.band.amber) });
  // Box colour follows the cushion band, so the two never disagree.
  const { text, tint, Icon } = TONE[s.tierAfter === "margin_call" ? "red" : band];

  const result = t("whatif.result", {
    pct: formatPct(Math.max(0, s.cushionAfter)),
    band: s.tierAfter === "margin_call" ? t("meter.call") : t(`wd.band.${band}` as Key),
  });

  return (
    <section className="rounded-2xl border border-border bg-card">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl p-4 text-left active:bg-surface-muted"
        >
          <span className="min-w-0">
            <span className="block text-[1.0625rem] font-semibold">{t("whatif.title")}</span>
            <span className="tabular block text-[0.875rem] text-ink-muted">
              {open ? t("whatif.body") : anyFall ? t(market !== null ? "whatif.closedMarket" : "whatif.closed", { pct: `${market ?? fallOf(pledged).pct}%`, result }) : result}
            </span>
          </span>
          <Chevron open={open} />
        </button>
      </h2>

      {open && (
        <div className="px-4 pb-4">
          {/* Sticky: the answer stays visible while you move a slider further down. */}
          <div className="sticky top-0 z-[1] -mx-4 bg-card px-4 pb-3">
            <div aria-live="polite" className={`rounded-xl px-3 py-2.5 ${tint} ${text}`}>
              <p className="tabular flex items-center gap-1.5 text-[1.0625rem] font-semibold">
                <Icon aria-hidden size={18} strokeWidth={2} className="shrink-0" />
                {result}
              </p>
              {/* Two lines reserved, so the sliders don't jump when the message changes. */}
              <p className="tabular mt-0.5 min-h-[2.75em] text-[0.875rem] leading-snug">{verdict}</p>
            </div>
          </div>

          <FallSlider
            label={t("whatif.all")}
            value={market ?? fallOf(pledged).pct}
            text={market === null ? fallText(pledged) : undefined}
            note={t("whatif.types")}
            onChange={setAll}
            strong
          />

          <ul className="divide-y divide-border border-y border-border">
            {groups.map(({ key, items }) => {
              const isOpen = openGroup === key;
              return (
                <li key={key}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenGroup(isOpen ? null : key)}
                    className="flex min-h-12 w-full items-center gap-2 py-2 text-left"
                  >
                    <span className="min-w-0 flex-1 text-[0.9375rem] font-medium">
                      {t(key)} <span className="tabular font-normal text-ink-muted">({items.length})</span>
                    </span>
                    <span className="tabular shrink-0 text-[0.9375rem] font-semibold">{fallText(items)}</span>
                    <Chevron open={isOpen} />
                  </button>
                  {isOpen && (
                    <div className="pb-2">
                      {movers(items).length > 1 && (
                        <FallSlider label={t("whatif.groupAll")} value={fallOf(movers(items)).pct} text={fallText(movers(items))} onChange={(v) => setMany(movers(items), v)} strong />
                      )}
                      {items.map((h) => {
                        const row = s.rows.find((x) => x.id === h.id)!;
                        return (
                          <FallSlider
                            key={h.id}
                            label={name(h)}
                            value={pctOf(h.id)}
                            onChange={(v) => setMany([h], v)}
                            note={
                              row.valueAfter < row.valueBefore
                                ? `${formatINR(row.valueBefore)} → ${formatINR(row.valueAfter)}`
                                : formatINR(row.valueBefore)
                            }
                          />
                        );
                      })}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <p className="tabular mt-3 text-[0.8125rem] text-ink-muted">
            {t("whatif.numbers", {
              limit: formatLimitShort(s.limitAfter),
              was: formatLimitShort(s.limitBefore),
              ltv: formatPct(ltvAfter),
              max: formatPct(ltvMax),
            })}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => onSeeSale(falls)}
              className="pressable min-h-11 flex-1 rounded-full border border-border bg-card px-3 text-[0.9375rem] font-medium text-primary"
            >
              {t("fix.sale")}
            </button>
            {anyFall && (
              <button
                type="button"
                onClick={() => setAll(0)}
                className="pressable min-h-11 rounded-full px-4 text-[0.9375rem] font-medium text-primary active:bg-primary-tint"
              >
                {t("whatif.reset")}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <ChevronDown aria-hidden size={20} className={`shrink-0 text-ink-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
  );
}

function FallSlider({
  label,
  value,
  text,
  note,
  strong,
  onChange,
}: {
  label: string;
  value: number;
  /** Shown instead of "−20%" when holdings have different falls. */
  text?: string;
  note?: string;
  strong?: boolean;
  onChange: (pct: number) => void;
}) {
  const shown = text ?? (value > 0 ? `−${value}%` : "0%");
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3">
        <span className={`min-w-0 text-[0.9375rem] leading-snug ${strong ? "font-semibold" : "font-medium"}`}>{label}</span>
        <span className="tabular shrink-0 text-[1.0625rem] font-semibold">{shown}</span>
      </span>
      {note && <span className="tabular block text-[0.8125rem] text-ink-muted">{note}</span>}
      <input
        type="range"
        min={0}
        max={MAX_FALL}
        step={1}
        value={value}
        aria-label={label}
        aria-valuetext={shown}
        onChange={(e) => onChange(Number(e.target.value))}
        className="range h-11 w-full"
      />
    </label>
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
      {loan.drawn > 0 && (
        <p className="tabular border-t border-border px-4 py-3 text-[0.875rem] text-ink-muted">{t("int.only", { amount: formatINR(loan.drawn) })}</p>
      )}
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
/** Latest entries shown first; "Show more" adds 10 at a time. */
const RECENT = 5;

export function History() {
  const t = useT();
  const fmt = useFormatDate();
  const name = useHoldingName();
  const holdings = useApp((s) => s.holdings);
  const ledger = useApp((s) => s.loan.ledger);
  const [shown, setShown] = useState(RECENT);
  if (ledger.length === 0) return null;
  const rows = [...ledger].reverse(); // newest first
  const left = rows.length - shown;
  return (
    <section className="rounded-2xl border border-border bg-card">
      <h2 className="px-4 pt-4 text-[1.0625rem] font-semibold">{t("hist.title")}</h2>
      <ul className="divide-y divide-border px-4 pb-1">
        {rows.slice(0, shown).map((e) => {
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
      {rows.length > RECENT && (
        <button
          type="button"
          onClick={() => setShown(left > 0 ? shown + 10 : RECENT)}
          className="flex min-h-12 w-full items-center justify-center rounded-b-2xl border-t border-border text-[0.9375rem] font-medium text-primary active:bg-surface-muted"
        >
          {left > 0 ? t("hist.more", { n: left }) : t("hist.less")}
        </button>
      )}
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
  const drawn = useApp((s) => s.loan.drawn);
  const pledgedIds = useApp((s) => s.loan.pledgedIds);
  const hasPayer = payoutHoldings(useCollateral(), pledgedIds).length > 0 && drawn > 0;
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

/** Limits, what's available and any margin call, from the units actually pledged. */
export function useLoanNumbers() {
  const holdings = useCollateral();
  const loan = useApp((s) => s.loan);
  const limit = eligibleLimit(holdings, loan.pledgedIds);
  const callLim = callLimit(holdings, loan.pledgedIds);
  const { inCall, shortfall } = marginCall(loan.drawn, callLim, limit, loan.marginCallStart !== null);
  return { limit, callLim, drawn: loan.drawn, available: Math.max(0, limit - loan.drawn), inCall, shortfall: roundShort(shortfall) };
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
