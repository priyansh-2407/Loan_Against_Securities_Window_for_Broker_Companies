"use client";
import { Construction } from "lucide-react";
import { ButtonLink } from "./Button";
import { FlowBar } from "./Chrome";
import { Hydrated } from "./Providers";
import { useT } from "@/lib/i18n";

/** Placeholder for flows built in later steps. */
export function ComingSoon() {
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
