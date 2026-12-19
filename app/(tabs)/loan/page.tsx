"use client";
/**
 * F5 Loan health dashboard.
 * Order on the page follows what a worried borrower needs first:
 * alert + fix (if any) → safety meter and numbers → what happens next → what-if detail → interest → sell order → history.
 */
import { HandCoins } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/las/Button";
import {
  AlertCard,
  DemoControls,
  History,
  SoldNotice,
  InterestCard,
  SellOrderCard,
  WhatIf,
  useLoanNumbers,
} from "@/components/las/LoanCards";
import { RepaySheet, SaleSheet } from "@/components/las/LoanSheets";
import { toast } from "sonner";
import { LoanTimeline } from "@/components/las/LoanTimeline";
import { SafetyMeter } from "@/components/las/SafetyMeter";
import { PayoutCard } from "@/components/las/PayoutCredit";
import { Hydrated } from "@/components/las/Providers";
import {
  alertTier,
  cureDaysLeft,
  cushion,
  formatINRShort,
  pledgeMorePotential,
  repayToSafe,
  formatLimitShort,
  formatShortfallShort,
} from "@/lib/engine";
import { useT } from "@/lib/i18n";
import { useApp, useLoanConfig } from "@/lib/state/store";

function Dashboard() {
  const t = useT();
  const router = useRouter();
  const track = useApp((s) => s.track);
  const holdings = useApp((s) => s.holdings);
  const pledgedUnits = useApp((s) => s.loan.pledgedUnits);
  const cfg = useLoanConfig();
  const { limit, callLim, drawn, available, inCall, shortfall } = useLoanNumbers();
  const marginCallStart = useApp((s) => s.loan.marginCallStart);
  const clock = useApp((s) => s.clock);
  const syncMarginCall = useApp((s) => s.syncMarginCall);
  // Older saved states may already be in a call without a start date.
  useEffect(() => syncMarginCall(), [syncMarginCall]);
  // Alerts, cushion and fixes use the margin-call limit; "available" uses the lending limit.
  const tier = drawn > 0 ? alertTier(cushion(drawn, callLim), cfg, inCall) : "none";
  // In a margin call the fix is the shortfall (back within the lending limit); otherwise, back to the safe level.
  const repayAmount = inCall ? shortfall : Math.min(drawn, repayToSafe(drawn, callLim, cfg.band.green));
  // Counts new holdings and extra units of holdings already pledged.
  const more = pledgeMorePotential(holdings, pledgedUnits);

  const [repayOpen, setRepayOpen] = useState(false);
  const [repaySource, setRepaySource] = useState("actions");
  const [sale, setSale] = useState<{ open: boolean; fall: number; falls?: Record<string, number> }>({ open: false, fall: 0.2 });

  // Log each alert tier once when it first appears (not on every render).
  const lastTier = useRef<string>("none");
  useEffect(() => {
    if (tier !== "none" && tier !== lastTier.current) track("alert_shown", { tier, cushion: Math.round(cushion(drawn, callLim) * 1000) / 1000 });
    lastTier.current = tier;
  }, [tier, drawn, callLim, track]);

  const openRepay = (source: string) => {
    setRepaySource(source);
    setRepayOpen(true);
  };
  const pledgeMore = (source: string) => {
    track("fix_action", { fix: "pledge_more", source });
    router.push("/pledge");
  };
  // "What would be sold" from an alert: preview the current shortfall, or the fall that would cause one.
  const seeSale = (source: string) => {
    track("fix_action", { fix: "see_sale", source });
    const c = cushion(drawn, callLim);
    setSale({ open: true, fall: inCall ? 0 : Math.min(0.5, Math.ceil(Math.max(0, c) * 100 + 1) / 100) });
  };
  const fixBtn = "pressable min-h-11 rounded-full px-4 text-[0.9375rem] font-medium";

  return (
    <div className="enter flex flex-col gap-4 px-5 pb-6 pt-6">
      <h1 className="text-[1.5rem] font-semibold">{t("dash.title")}</h1>

      <AlertCard
        tier={tier}
        drawn={drawn}
        callLim={callLim}
        limit={limit}
        shortfall={shortfall}
        repay={repayAmount}
        daysLeft={marginCallStart ? cureDaysLeft(marginCallStart, clock) : undefined}
      >
        {tier === "margin_call" && (
          <ButtonLink href="/margin-call" size="md" className="w-full">
            {t("alert.call.cta")}
          </ButtonLink>
        )}
        {repayAmount > 0 && (
          <button
            type="button"
            onClick={() => openRepay("alert")}
            className={`${fixBtn} ${tier === "margin_call" ? "border border-primary bg-card text-primary" : "bg-primary text-on-primary"}`}
          >
            {t("fix.repay", { amount: formatShortfallShort(repayAmount) })}
          </button>
        )}
        {more.ids.length > 0 && (
          <button type="button" onClick={() => pledgeMore("alert")} className={`${fixBtn} border border-primary bg-card text-primary`}>
            {t("fix.pledgeAdds", { amount: formatLimitShort(more.adds) })}
          </button>
        )}
        <button type="button" onClick={() => seeSale("alert")} className={`${fixBtn} border border-border bg-card text-ink`}>
          {t("fix.sale")}
        </button>
      </AlertCard>

      <SoldNotice />

      <section className="rounded-2xl bg-hero p-4 text-hero-ink">
        <SafetyMeter drawn={drawn} callLim={callLim} inCall={inCall} />
        <dl className="mt-4 grid grid-cols-3 divide-x divide-hero-track border-t border-hero-track pt-3 text-center">
          {[
            [t("dash.drawn"), drawn],
            [t("dash.limit"), limit],
            [t("dash.available"), available],
          ].map(([k, v]) => (
            <div key={k as string} className="px-1">
              <dt className="text-[0.8125rem] text-hero-muted">{k}</dt>
              <dd className="tabular text-[1.0625rem] font-semibold">{k === t("dash.drawn") ? formatINRShort(v as number) : formatLimitShort(v as number)}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <ButtonLink
            href="/withdraw"
            size="md"
            variant="secondary"
            onClick={() => track("withdraw_started", { from: "dashboard" })}
          >
            {t("dash.act.withdraw")}
          </ButtonLink>
          <button
            type="button"
            disabled={drawn <= 0}
            onClick={() => openRepay("actions")}
            className="pressable min-h-11 rounded-full border border-border bg-card text-[0.9375rem] font-medium disabled:opacity-50"
          >
            {t("dash.act.repay")}
          </button>
          <button
            type="button"
            // Nothing left to pledge: say why instead of greying out, which looks broken.
            onClick={() => (more.ids.length ? pledgeMore("actions") : toast(t("dash.pledge.none"), { description: t("dash.pledge.noneSub") }))}
            className="pressable min-h-11 rounded-full border border-border bg-card text-[0.9375rem] font-medium"
          >
            {t("dash.act.pledge")}
          </button>
        </div>
      </section>

      <LoanTimeline />
      {drawn > 0 && <WhatIf onSeeSale={(falls) => setSale({ open: true, fall: 0, falls })} />}
      <InterestCard />
      <PayoutCard />
      <SellOrderCard onEdit={() => setSale((s) => ({ ...s, open: true }))} />
      <History />
      <DemoControls />

      <RepaySheet open={repayOpen} onOpenChange={setRepayOpen} source={repaySource} />
      <SaleSheet
        open={sale.open}
        onOpenChange={(open) => setSale((s) => ({ ...s, open }))}
        fall={sale.fall}
        falls={sale.falls}
      />
    </div>
  );
}

function LoanPageContent() {
  const t = useT();
  const track = useApp((s) => s.track);
  const pledgedIds = useApp((s) => s.loan.pledgedIds);
  const holdings = useApp((s) => s.holdings);
  // Same rule as the withdraw screen: only pledges of holdings that still exist count.
  const active = pledgedIds.some((id) => holdings.some((h) => h.id === id));

  if (active) return <Dashboard />;

  return (
    <div className="enter flex flex-col items-center gap-3 px-6 pt-24 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-primary-tint text-primary">
        <HandCoins aria-hidden size={26} strokeWidth={1.75} />
      </span>
      <h1 className="text-[1.25rem] font-semibold">{t("loan.empty.title")}</h1>
      <p className="max-w-72 text-[0.9375rem] text-ink-muted">{t("loan.empty.body")}</p>
      <ButtonLink href="/eligibility" onClick={() => track("borrow_tapped", { from: "loan_tab" })} className="mt-3">
        {t("loan.empty.cta")}
      </ButtonLink>
    </div>
  );
}

export default function LoanPage() {
  return (
    <Hydrated>
      <LoanPageContent />
    </Hydrated>
  );
}
