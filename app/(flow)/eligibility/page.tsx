"use client";
/** Placeholder until F2 is built in the next step. */
import { Construction } from "lucide-react";
import { ButtonLink } from "@/components/las/Button";
import { FlowBar } from "@/components/las/Chrome";
import { Hydrated } from "@/components/las/Providers";
import { useT } from "@/lib/i18n";

export default function EligibilityPlaceholder() {
  const t = useT();
  return (
    <>
      <FlowBar />
      <Hydrated>
        <div className="enter flex flex-col items-center gap-3 px-6 pt-20 text-center">
          <Construction aria-hidden size={32} strokeWidth={1.5} className="text-ink-muted" />
          <h1 className="text-[20px] font-semibold">{t("soon.title")}</h1>
          <p className="text-[15px] text-ink-muted">{t("soon.body")}</p>
          <ButtonLink href="/" variant="secondary" className="mt-4">
            {t("nav.portfolio")}
          </ButtonLink>
        </div>
      </Hydrated>
    </>
  );
}
