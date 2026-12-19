"use client";
/**
 * F7 REIT/InvIT payouts settle interest.
 * Shows what a payout really covers in ₹, then three choices with the consequence of each.
 * Research: only 1 of 15 asked for this and none held REITs, so it's optional, off by
 * default and never pushed. It's a hypothesis for REIT/InvIT holders, still to validate.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button, ButtonLink } from "@/components/las/Button";
import { FlowBar, StickyFooter } from "@/components/las/Chrome";
import { useHoldingName } from "@/components/las/Holding";
import { DemoControls } from "@/components/las/LoanCards";
import { useCreditLine } from "@/components/las/PayoutCredit";
import { FreshFlow } from "@/components/las/FreshFlow";
import { Hydrated } from "@/components/las/Providers";
import { CONFIG } from "@/config/defaults";
import { creditTotal, formatINR, freeUnits, formatPct, nextPayoutDate, payoutHoldings, payoutOutlook, type PayoutMode } from "@/lib/engine";
import { useFormatDate, useT, type Key } from "@/lib/i18n";
import { useApp, useCollateral } from "@/lib/state/store";

const MODES: PayoutMode[] = ["off", "interest", "interest_and_principal"];

export default function PayoutsPage() {
  return (
    <Hydrated>
      <FreshFlow>
        <Payouts />
      </FreshFlow>
    </Hydrated>
  );
}

function Payouts() {
  const t = useT();
  const fmt = useFormatDate();
  const name = useHoldingName();
  const router = useRouter();
  const owned = useApp((s) => s.holdings);
  const holdings = useCollateral();
  const loan = useApp((s) => s.loan);
  const clock = useApp((s) => s.clock);
  const setPayoutMode = useApp((s) => s.setPayoutMode);
  const creditLine = useCreditLine();
  const [mode, setMode] = useState<PayoutMode>(loan.payoutMode);

  const payers = payoutHoldings(holdings, loan.pledgedIds);
  const credit = creditTotal(loan.credit);
  const unpledgedPayer = payoutHoldings(owned, owned.map((h) => h.id)).some((h) => freeUnits(h, loan.pledgedUnits) > 0);

  if (payers.length === 0 && credit <= 0) {
    return (
      <>
        <FlowBar onBack={() => router.push("/loan")} />
        <main className="enter flex flex-1 flex-col items-center gap-3 px-6 pt-20 text-center">
          <h1 className="text-balance text-[1.25rem] font-semibold">{t("pay.none.title")}</h1>
          <p className="max-w-72 text-[0.9375rem] text-ink-muted">{t(unpledgedPayer ? "pay.none.pledge" : "pay.none.body")}</p>
          <ButtonLink href={unpledgedPayer ? "/pledge" : "/loan"} className="mt-3">
            {t(unpledgedPayer ? "pay.none.cta" : "mc.none.cta")}
          </ButtonLink>
        </main>
      </>
    );
  }

  const o = payoutOutlook(holdings, loan.pledgedIds, loan.drawn);
  const rows: [Key, string][] = [
    ["pay.next", t("pay.nextValue", { amount: formatINR(o.quarterly), date: fmt(nextPayoutDate(clock)) })],
  ];
  if (loan.drawn > 0) rows.push(["pay.interest", t("pay.interestValue", { amount: formatINR(o.monthlyInterest * 3) })]);
  const detail: Record<PayoutMode, string> = {
    off: t("pay.off.body"),
    interest: t("pay.int.body"),
    interest_and_principal:
      t("pay.both.body", { n: CONFIG.creditToPrincipalAfterMonths }) +
      (loan.drawn > 0
        ? ` ${o.leftover > 0 ? t("pay.both.some", { amount: formatINR(o.leftover) }) : t("pay.both.none")}`
        : ""),
  };

  return (
    <>
      <FlowBar onBack={() => router.push("/loan")} />
      <main className="enter flex flex-1 flex-col gap-4 px-5 pb-4 pt-2">
        <div>
          <h1 className="text-balance text-[1.5rem] font-semibold leading-tight">{t("pay.title")}</h1>
          <p className="mt-1.5 text-[0.9375rem] text-ink-muted">{t("pay.body")}</p>
        </div>

        {payers.length > 0 && (
          <section className="rounded-2xl border border-border bg-card px-4 pb-4 pt-1">
            <dl className="divide-y divide-border">
              {rows.map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-4 py-3">
                  <dt className="shrink-0 text-[0.9375rem] text-ink-muted">{t(k)}</dt>
                  <dd className="tabular text-balance text-right text-[0.9375rem] font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            {loan.drawn <= 0 && <p className="text-[0.9375rem] leading-snug">{t("pay.noLoan")}</p>}
            {loan.drawn > 0 && (
              <>
                <div aria-hidden className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${o.share * 100}%` }} />
                </div>
                <p className="mt-2.5 text-[0.9375rem] leading-snug">
                  {o.share >= 1 ? t("pay.shareAll") : t("pay.share", { pct: formatPct(o.share) })}
                </p>
              </>
            )}
            <p className="mt-2 text-[0.8125rem] text-ink-muted">
              {t("pay.from", {
                list: payers
                  .map((h) => t("pay.fromItem", { name: name(h), units: h.units.toLocaleString("en-IN"), rate: formatINR(h.payoutPerUnit ?? 0, 2) }))
                  .join("; "),
              })}
            </p>
          </section>
        )}

        {(credit > 0 || loan.payoutMode !== "off") && (
          <section className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[0.9375rem] font-semibold">{t("pay.credit.title")}</h2>
              <span className="tabular text-[1.25rem] font-semibold">{formatINR(credit)}</span>
            </div>
            <p className="mt-1 text-[0.875rem] text-ink-muted">{creditLine}</p>
          </section>
        )}

        <fieldset className="flex min-w-0 flex-col gap-2.5">
          <legend className="mb-2.5 text-[1.0625rem] font-semibold">{t("pay.choose")}</legend>
          {MODES.map((m) => {
            const on = mode === m;
            return (
              <label
                key={m}
                className={`pressable flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${
                  on ? "border-primary bg-primary-tint/50" : "border-border bg-card"
                }`}
              >
                <input type="radio" name="payout-mode" value={m} checked={on} onChange={() => setMode(m)} className="peer sr-only" />
                <span
                  aria-hidden
                  className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${
                    on ? "border-primary" : "border-ink-muted/50"
                  }`}
                >
                  {on && <span className="size-2.5 rounded-full bg-primary" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[1rem] font-semibold">{t(`pay.mode.${m}` as Key)}</span>
                  <span className="tabular mt-0.5 block text-pretty text-[0.875rem] leading-snug text-ink-muted">{detail[m]}</span>
                </span>
              </label>
            );
          })}
        </fieldset>

        <p className="text-[0.8125rem] leading-snug text-ink-muted">{t("pay.note")}</p>
        <DemoControls />
      </main>
      <StickyFooter screen="payouts">
        <Button
          disabled={mode === loan.payoutMode}
          onClick={() => {
            setPayoutMode(mode);
            toast.success(t(`pay.saved.${mode}` as Key));
            router.push("/loan");
          }}
        >
          {t("pay.save")}
        </Button>
      </StickyFooter>
    </>
  );
}
