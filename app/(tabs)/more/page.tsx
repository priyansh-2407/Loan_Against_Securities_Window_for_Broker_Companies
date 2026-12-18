"use client";
import { Hydrated } from "@/components/las/Providers";
import { Info, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LangToggle } from "@/components/las/Chrome";
import { useT } from "@/lib/i18n";
import { useApp } from "@/lib/state/store";

function MorePageContent() {
  const t = useT();
  const router = useRouter();
  const resetDemo = useApp((s) => s.resetDemo);

  return (
    <div className="enter flex flex-col gap-6 px-5 pt-4">
      <h1 className="text-[24px] font-semibold">{t("more.title")}</h1>

      <section className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
        <span className="text-[15px] font-medium">{t("more.language")}</span>
        <LangToggle />
      </section>

      <section>
        <h2 className="mb-2 px-1 text-[13px] font-medium uppercase tracking-wide text-ink-muted">{t("more.demo")}</h2>
        <div className="rounded-2xl border border-border bg-card">
          <button
            type="button"
            onClick={() => {
              resetDemo();
              toast(t("more.resetDone"));
              router.push("/");
            }}
            className="pressable flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px] font-medium text-risk active:bg-surface-muted"
          >
            <RotateCcw aria-hidden size={20} strokeWidth={1.75} />
            {t("more.reset")}
          </button>
        </div>
      </section>

      <section className="flex gap-3 rounded-2xl bg-surface-muted p-4">
        <Info aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-ink-muted" />
        <p className="text-[14px] text-ink-muted">{t("more.about")}</p>
      </section>
    </div>
  );
}

export default function MorePage() {
  return (
    <Hydrated>
      <MorePageContent />
    </Hydrated>
  );
}
