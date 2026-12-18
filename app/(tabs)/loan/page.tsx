"use client";
import { Hydrated } from "@/components/las/Providers";
import { HandCoins } from "lucide-react";
import { ButtonLink } from "@/components/las/Button";
import { useT } from "@/lib/i18n";
import { useApp } from "@/lib/state/store";

/** Loan tab. Until F5, shows the empty state. */
function LoanPageContent() {
  const t = useT();
  const track = useApp((s) => s.track);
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
