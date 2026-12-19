"use client";
/**
 * F6 Margin call: what happened in ₹, how long you have, and three choices with the exact
 * consequence of each, then exactly what would be sold, in your order, if nothing is fixed.
 * Research: 27% understood what a 20% fall does; 53% fear losing their investments.
 * All numbers come from lib/engine (marginCallPlan, cureDeadline, cureDaysLeft).
 */
import { ArrowDownLeft, CircleOff, Lock, OctagonAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/las/Button";
import { FlowBar, StickyFooter } from "@/components/las/Chrome";
import { useHoldingName } from "@/components/las/Holding";
import { DemoControls } from "@/components/las/LoanCards";
import { RepaySheet, SaleSheet } from "@/components/las/LoanSheets";
import { FreshFlow } from "@/components/las/FreshFlow";
import { Hydrated } from "@/components/las/Providers";
import { CONFIG } from "@/config/defaults";
import {
  cureDaysLeft,
  cureDeadline,
  formatINR,
  formatPct,
  marginCallPlan,
  formatLimit,
  formatShortfall,
} from "@/lib/engine";
import { useFormatDate, useT } from "@/lib/i18n";
import { useApp, useLoanConfig } from "@/lib/state/store";

export default function MarginCallPage() {
  return (
    <Hydrated>
      <FreshFlow>
        <MarginCall />
      </FreshFlow>
    </Hydrated>
  );
}

function MarginCall() {
  const t = useT();
  const fmt = useFormatDate();
  const name = useHoldingName();
  const router = useRouter();
  const holdings = useApp((s) => s.holdings);
  const loan = useApp((s) => s.loan);
  const clock = useApp((s) => s.clock);
  const track = useApp((s) => s.track);
  const syncMarginCall = useApp((s) => s.syncMarginCall);
  const [repayOpen, setRepayOpen] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);

  // Older saved states may be in a call without a start date yet.
  useEffect(() => syncMarginCall(), [syncMarginCall]);

  const cfg = useLoanConfig();
  const plan = marginCallPlan(holdings, loan.pledgedUnits, loan.sellOrder, loan.drawn, loan.marginCallStart !== null, cfg);

  if (!plan.inCall) {
    return (
      <>
        <FlowBar onBack={() => router.push("/loan")} />
        <main className="enter flex flex-1 flex-col items-center gap-3 px-6 pt-20 text-center">
          <h1 className="text-[1.25rem] font-semibold">{t("mc.none.title")}</h1>
          <p className="max-w-72 text-[0.9375rem] text-ink-muted">{t("mc.none.body")}</p>
          <ButtonLink href="/loan" className="mt-3">
            {t("mc.none.cta")}
          </ButtonLink>
        </main>
      </>
    );
  }

  const start = loan.marginCallStart ?? clock;
  const deadline = cureDeadline(start);
  const left = cureDaysLeft(start, clock);
  const elapsed = CONFIG.cureDays - left;
  const daysText = left === 0 ? t("mc.lastDay") : left === 1 ? t("mc.dayLeft") : t("mc.daysLeft", { n: left });
  const pledgeNames = holdings
    .filter((h) => plan.pledge.ids.includes(h.id))
    .map((h) => (loan.pledgedUnits[h.id] > 0 ? t("mc.pledge.moreOf", { name: name(h) }) : name(h)))
    .join(", ");

  return (
    <>
      <FlowBar onBack={() => router.push("/loan")} />
      <main className="enter flex flex-1 flex-col gap-4 px-5 pb-4 pt-2">
        {/* What happened, in ₹ */}
        <section className="rounded-2xl border border-risk/30 bg-risk-tint p-4">
          <p className="flex items-center gap-2 text-[0.9375rem] font-semibold text-risk">
            <OctagonAlert aria-hidden size={18} />
            {t("mc.title")}
          </p>
          <h1 className="tabular mt-1 text-balance text-[1.75rem] font-semibold leading-tight">{t("mc.short", { amount: formatShortfall(plan.shortfall) })}</h1>
          <p className="mt-1.5 text-[0.9375rem] leading-snug">
            {t("mc.why", { limit: formatLimit(plan.limit), drawn: formatINR(plan.drawn) })}
          </p>

          {/* 7-day countdown: one segment per day, text carries the meaning */}
          <div className="mt-4">
            <p className="text-[1.0625rem] font-semibold text-risk">{daysText}</p>
            <div aria-hidden className="mt-2 grid gap-1" style={{ gridTemplateColumns: `repeat(${CONFIG.cureDays}, 1fr)` }}>
              {Array.from({ length: CONFIG.cureDays }, (_, i) => (
                <span key={i} className={`h-2 rounded-full ${i < elapsed ? "bg-risk" : "bg-card"}`} />
              ))}
            </div>
            <p className="mt-2 text-[0.875rem] text-ink-muted">{t("mc.by", { date: fmt(deadline) })}</p>
          </div>
        </section>

        <h2 className="mt-1 text-[1.0625rem] font-semibold">{t("mc.options")}</h2>

        <Option icon={<ArrowDownLeft aria-hidden size={20} />} title={t("mc.repay.title")} tone="primary">
          <p>{t("mc.repay.body", { min: formatShortfall(plan.shortfall), safe: formatShortfall(plan.repaySafe), target: formatPct(cfg.band.green) })}</p>
          <Button
            size="md"
            className="mt-3"
            onClick={() => setRepayOpen(true)}
          >
            {t("mc.repay.cta")}
          </Button>
        </Option>

        <Option icon={<Lock aria-hidden size={20} />} title={t("mc.pledge.title")}>
          {plan.pledge.ids.length === 0 ? (
            <p>{t("mc.pledge.none")}</p>
          ) : (
            <>
              <p>
                {plan.pledge.covers
                  ? t("mc.pledge.covers", { names: pledgeNames, adds: formatLimit(plan.pledge.adds) })
                  : t("mc.pledge.partial", {
                      names: pledgeNames,
                      adds: formatLimit(plan.pledge.adds),
                      short: formatShortfall(plan.pledge.stillShort),
                    })}
              </p>
              <Button
                size="md"
                variant="secondary"
                className="mt-3"
                onClick={() => {
                  track("fix_action", { fix: "pledge_more", source: "margin_call" });
                  router.push("/pledge");
                }}
              >
                {t("mc.pledge.cta")}
              </Button>
            </>
          )}
        </Option>

        <Option icon={<CircleOff aria-hidden size={20} />} title={t("mc.nothing.title")}>
          {/* If even everything pledged can't cover it, say so instead of "only what's needed". */}
          <p>
            {t(plan.sale.uncovered > 0 ? "mc.nothing.all" : "mc.nothing.body", {
              date: fmt(deadline),
              total: formatINR(plan.sale.totalProceeds),
              after: formatINR(plan.sale.loanAfter),
            })}
          </p>
          {plan.sale.uncovered > 0 && (
            <p className="mt-2 rounded-xl bg-risk-tint px-3 py-2 text-[0.875rem] text-risk">
              {t("mc.nothing.uncovered", { amount: formatShortfall(plan.sale.uncovered) })}
            </p>
          )}
        </Option>

        {/* Exactly what would be sold, in the user's order */}
        <section className="rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between gap-3 px-4 pt-3">
            <h2 className="text-[0.9375rem] font-semibold">{t("mc.sale.title", { date: fmt(deadline) })}</h2>
            <button
              type="button"
              onClick={() => setOrderOpen(true)}
              className="pressable -mr-2 min-h-11 shrink-0 rounded-full px-3 text-[0.9375rem] font-medium text-primary active:bg-primary-tint"
            >
              {t("mc.sale.edit")}
            </button>
          </div>
          <ol className="divide-y divide-border px-4">
            {plan.sale.sales.map((sale, i) => {
              const h = holdings.find((x) => x.id === sale.holdingId);
              return h ? (
                <li key={sale.holdingId} className="flex items-start gap-3 py-3">
                  <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-risk-tint text-[0.8125rem] font-semibold text-risk">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9375rem]">{name(h)}</span>
                    <span className="tabular block text-[0.8125rem] text-ink-muted">
                      {t("sale.units", {
                        units: sale.units.toLocaleString("en-IN", { maximumFractionDigits: 3 }),
                        amount: formatINR(sale.proceeds),
                      })}
                    </span>
                  </span>
                </li>
              ) : null;
            })}
            <li className="flex items-center justify-between gap-3 py-3 font-semibold">
              <span className="text-[0.9375rem]">{t("sale.total")}</span>
              <span className="tabular text-[0.9375rem]">{formatINR(plan.sale.totalProceeds)}</span>
            </li>
          </ol>
          <p className="px-4 pb-4 text-[0.8125rem] text-ink-muted">{t("mc.sale.note", { drawn: formatINR(plan.drawn) })}</p>
        </section>

        <DemoControls />
      </main>
      <StickyFooter screen="margin_call">
        <ButtonLink href="/loan" variant="ghost">
          {t("mc.none.cta")}
        </ButtonLink>
      </StickyFooter>

      <RepaySheet open={repayOpen} onOpenChange={setRepayOpen} source="margin_call" />
      <SaleSheet open={orderOpen} onOpenChange={setOrderOpen} fall={0} />
    </>
  );
}

function Option({
  icon,
  title,
  tone,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  tone?: "primary";
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h3 className="flex items-center gap-2.5 text-[1.0625rem] font-semibold">
        <span
          className={`grid size-9 shrink-0 place-items-center rounded-full ${
            tone === "primary" ? "bg-primary-tint text-primary" : "bg-surface-muted text-ink-muted"
          }`}
        >
          {icon}
        </span>
        {title}
      </h3>
      <div className="mt-2 text-[0.9375rem] leading-snug text-ink">{children}</div>
    </section>
  );
}
