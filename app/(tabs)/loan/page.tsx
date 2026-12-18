"use client";
import { Hydrated } from "@/components/las/Providers";
import { HandCoins } from "lucide-react";
import { ButtonLink } from "@/components/las/Button";
import { CushionBar } from "@/components/las/CushionBar";
import { eligibleLimit, formatINR } from "@/lib/engine";
import { useT } from "@/lib/i18n";
import { useApp } from "@/lib/state/store";

/** Loan tab. Until F5, shows the empty state. */
function LoanPageContent() {
  const t = useT();
  const track = useApp((s) => s.track);
  const holdings = useApp((s) => s.holdings);
  const pledgedIds = useApp((s) => s.loan.pledgedIds);
  const limit = eligibleLimit(holdings, pledgedIds);
  const drawn = useApp((s) => s.loan.drawn);

  // Interim until F5: show what's drawn and the cushion.
  if (pledgedIds.length > 0 && drawn > 0) {
    return (
      <div className="enter flex flex-col gap-4 px-5 pt-6">
        <h1 className="text-[24px] font-semibold">{t("loan.active.title")}</h1>
        <section className="rounded-2xl border border-border bg-card p-5">
          <p className="text-[15px] text-ink-muted">{t("loan.active.drawn")}</p>
          <p className="tabular text-[36px] font-semibold leading-tight tracking-tight">{formatINR(drawn)}</p>
          <p className="mt-1 text-[15px] text-ink-muted">
            {t("loan.active.available", { amount: formatINR(Math.max(0, limit - drawn)) })}
          </p>
        </section>
        <section className="rounded-2xl border border-border bg-card p-4">
          <CushionBar used={drawn} limit={limit} />
        </section>
        <p className="text-[14px] text-ink-muted">{t("loan.active.body")}</p>
      </div>
    );
  }

  if (pledgedIds.length > 0) {
    return (
      <div className="enter flex flex-col items-center gap-2 px-6 pt-20 text-center">
        <h1 className="text-[20px] font-semibold">{t("loan.ready.title")}</h1>
        <p className="tabular text-[40px] font-semibold leading-tight tracking-tight">{formatINR(limit)}</p>
        <p className="max-w-72 text-[15px] text-ink-muted">{t("loan.ready.body")}</p>
        <ButtonLink href="/withdraw" onClick={() => track("withdraw_started", { from: "loan_tab" })} className="mt-4">
          {t("loan.ready.cta")}
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="enter flex flex-col items-center gap-3 px-6 pt-24 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-primary-tint text-primary">
        <HandCoins aria-hidden size={26} strokeWidth={1.75} />
      </span>
      <h1 className="text-[20px] font-semibold">{t("loan.empty.title")}</h1>
      <p className="max-w-72 text-[15px] text-ink-muted">{t("loan.empty.body")}</p>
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
