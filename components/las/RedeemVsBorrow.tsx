"use client";
/**
 * Redeem vs borrow (F4): for the amount being withdrawn, what would selling cost instead?
 * Two verdicts, certain costs first, growth second (an assumption), so we never push borrowing.
 * All maths comes from lib/engine/redeemVsBorrow; this file only lays it out.
 */
import { useState } from "react";
import { Sheet } from "@/components/las/Sheet";
import { useHoldingName } from "@/components/las/Holding";
import { CONFIG } from "@/config/defaults";
import type { DemoHolding } from "@/lib/data/portfolio";
import { formatINR, formatPct, holdingValue, redeemVsBorrow } from "@/lib/engine";
import { useT } from "@/lib/i18n";
import { useApp } from "@/lib/state/store";

/** Never longer than the loan itself (12 months). */
const MONTHS = [3, 6, 9, 12].filter((m) => m <= CONFIG.termMonths);

/** Holdings you could sell to raise cash: anything with a value except F&O. */
function sellable(holdings: DemoHolding[]) {
  return holdings.filter((h) => h.kind !== "fno" && holdingValue(h) > 0);
}

/** Default to the biggest equity fund: the most common thing people redeem in an emergency. */
function defaultHolding(holdings: DemoHolding[]): string | undefined {
  const list = sellable(holdings).sort((a, b) => holdingValue(b) - holdingValue(a));
  return (list.find((h) => h.kind === "equity_mf") ?? list[0])?.id;
}

export function RedeemVsBorrowSheet({
  open,
  onOpenChange,
  amount,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  amount: number;
}) {
  const t = useT();
  const name = useHoldingName();
  const holdings = useApp((s) => s.holdings);
  const today = useApp((s) => s.clock);
  const feePaid = useApp((s) => s.loan.feePaid);
  const options = sellable(holdings);
  const [holdingId, setHoldingId] = useState(() => defaultHolding(holdings));
  const [months, setMonths] = useState(6);
  const h = options.find((x) => x.id === holdingId) ?? options[0];

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("rvb.title")} description={t("rvb.desc", { amount: formatINR(amount) })}>
      {h && amount > 0 ? (
        <Body h={h} amount={amount} months={months} today={today} feePaid={feePaid}>
          <label className="flex flex-col gap-1.5">
            <span className="text-[0.875rem] font-medium text-ink-muted">{t("rvb.holding")}</span>
            <select
              value={h.id}
              onChange={(e) => setHoldingId(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-border bg-card px-3 text-[1rem] font-medium"
            >
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {name(o)}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="flex min-w-0 flex-col gap-1.5">
            <legend className="mb-1.5 text-[0.875rem] font-medium text-ink-muted">{t("rvb.months")}</legend>
            <div className="grid grid-cols-4 gap-2">
              {MONTHS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={months === m}
                  onClick={() => setMonths(m)}
                  className={`pressable min-h-11 rounded-full border text-[0.875rem] font-medium ${
                    months === m ? "border-primary bg-primary text-on-primary" : "border-border bg-card text-ink"
                  }`}
                >
                  {t("rvb.monthsChip", { n: m })}
                </button>
              ))}
            </div>
          </fieldset>
        </Body>
      ) : null}
    </Sheet>
  );
}

function Body({
  h,
  amount,
  months,
  today,
  feePaid,
  children,
}: {
  h: DemoHolding;
  amount: number;
  months: number;
  today: string;
  feePaid: boolean;
  children: React.ReactNode;
}) {
  const t = useT();
  const r = redeemVsBorrow({ amount, months, holding: h, today, feeAlreadyPaid: feePaid });
  const yearly = CONFIG.expectedReturn[h.kind];
  const rate = formatPct(yearly, Number.isInteger(Math.round(yearly * 1000) / 10) ? 0 : 1); // 12%, 6.5%
  const value = holdingValue(h);

  const certain =
    r.breakevenCertainMonths === 0
      ? t("rvb.v.certainNever")
      : r.certainBeyondHorizon
        ? t("rvb.v.certainLong", { n: CONFIG.termMonths })
        : t("rvb.v.certain", { n: r.breakevenCertainMonths });
  // Growth is uncertain, so it is judged only at the chosen duration (see engine comment).
  const gap = { n: months, rate, gap: formatINR(Math.abs(r.withGrowthGap)) };
  const growth = r.withGrowthGap > 0 ? t("rvb.v.growthBorrow", gap) : t("rvb.v.growthSell", gap);

  return (
    <div className="flex flex-col gap-4">
      {children}
      {amount > value && <p className="rounded-xl bg-watch-tint px-3 py-2.5 text-[0.875rem] text-watch">{t("rvb.tooBig", { value: formatINR(value) })}</p>}

      <div className="grid gap-3">
        <CostCard
          title={t("rvb.sell")}
          rows={[
            [t("rvb.exitLoad"), formatINR(r.redeem.exitLoad)],
            [t("rvb.tax"), formatINR(r.redeem.tax)],
          ]}
          totalLabel={t("rvb.fixed")}
          total={formatINR(r.redeem.certain)}
          extra={[t("rvb.growth"), formatINR(r.redeem.growthForgone)]}
        />
        <CostCard
          title={t("rvb.borrow")}
          rows={[
            [t("rvb.interest", { n: months }), formatINR(r.borrow.interest)],
            [t("rvb.fee"), feePaid ? t("rvb.feePaid") : formatINR(r.borrow.fee)],
          ]}
          totalLabel={t("rvb.total")}
          total={formatINR(r.borrow.total)}
        />
      </div>

      <div className="flex flex-col gap-2 rounded-2xl bg-primary-tint p-4 text-[0.9375rem] leading-snug text-ink">
        <p className="font-medium">{certain}</p>
        <p className="text-ink-muted">{growth}</p>
      </div>
      <p className="text-[0.8125rem] text-ink-muted">{t("rvb.note")}</p>
    </div>
  );
}

function CostCard({
  title,
  rows,
  totalLabel,
  total,
  extra,
}: {
  title: string;
  rows: [string, string][];
  totalLabel: string;
  total: string;
  extra?: [string, string];
}) {
  return (
    <section className="rounded-2xl border border-border bg-card">
      <h3 className="px-4 pt-3 text-[0.9375rem] font-semibold">{title}</h3>
      <dl className="px-4 pb-1">
        {rows.map(([k, v]) => (
          <Line key={k} k={k} v={v} />
        ))}
        <Line k={totalLabel} v={total} strong />
      </dl>
      {extra && (
        <dl className="border-t border-dashed border-border px-4 py-1">
          <Line k={extra[0]} v={extra[1]} muted />
        </dl>
      )}
    </section>
  );
}

function Line({ k, v, strong, muted }: { k: string; v: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`flex items-start justify-between gap-4 py-2 ${strong ? "border-t border-border" : ""}`}>
      <dt className={`text-[0.9375rem] ${muted ? "text-ink-muted" : strong ? "font-medium" : "text-ink-muted"}`}>{k}</dt>
      <dd className={`tabular shrink-0 text-right text-[0.9375rem] ${strong ? "font-semibold" : "font-medium"} ${muted ? "text-ink-muted" : ""}`}>{v}</dd>
    </div>
  );
}
