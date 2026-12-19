"use client";
/** Settings: how the app looks and reads, how early it warns you, help, and the demo controls. */
import { ArrowDownUp, ChartNoAxesColumn, ChevronRight, Pencil, CircleHelp, Coins, Headset, Info, Play, RotateCcw, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { HowItWorksSheet } from "@/components/las/HowItWorks";
import { SaleSheet } from "@/components/las/LoanSheets";
import { Hydrated } from "@/components/las/Providers";
import { Segmented } from "@/components/las/Segmented";
import { WARN_LEVELS } from "@/config/defaults";
import { DEMO_BANK } from "@/lib/data/portfolio";
import { formatPct } from "@/lib/engine";
import { useT } from "@/lib/i18n";
import { useApp } from "@/lib/state/store";

export default function SettingsPage() {
  return (
    <Hydrated>
      <Settings />
    </Hydrated>
  );
}

function Settings() {
  const t = useT();
  const router = useRouter();
  const { lang, theme, textSize, warnAt, setLang, setPrefs, resetDemo, track } = useApp.getState();
  // Subscribe to the values that change on this screen.
  useApp((s) => `${s.lang}|${s.theme}|${s.textSize}|${s.warnAt}`);
  const orderCount = useApp((s) => s.loan.sellOrder.length);
  const [how, setHow] = useState(false);
  const [order, setOrder] = useState(false);

  return (
    <div className="enter flex flex-col gap-6 px-5 pb-2 pt-6">
      <h1 className="text-[1.625rem] font-semibold">{t("set.title")}</h1>

      <section className="flex items-center gap-3 rounded-2xl bg-hero p-4 text-hero-ink">
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary text-[1.0625rem] font-semibold text-on-primary">
          DI
        </span>
        <span className="min-w-0">
          <span className="block text-[1.0625rem] font-semibold">{t("set.profile")}</span>
          <span className="block text-[0.875rem] text-hero-muted">
            {DEMO_BANK.name} {DEMO_BANK.masked}
          </span>
        </span>
      </section>

      <Group title={t("set.look")}>
        <div className="flex flex-col gap-5 p-4">
          <Segmented
            label={t("set.theme")}
            value={theme}
            options={(["light", "dark", "system"] as const).map((v) => ({ value: v, label: t(`set.theme.${v}`) }))}
            onChange={(v) => setPrefs({ theme: v })}
          />
          <Segmented
            label={t("set.language")}
            value={lang}
            options={[
              { value: "en", label: "English", lang: "en" },
              { value: "hi", label: "हिंदी", lang: "hi" },
            ]}
            onChange={setLang}
          />
          <Segmented
            label={t("set.text")}
            value={textSize}
            options={(["normal", "large", "larger"] as const).map((v) => ({ value: v, label: t(`set.text.${v}`) }))}
            onChange={(v) => setPrefs({ textSize: v })}
          />
        </div>
      </Group>

      <Group title={t("set.loan")}>
        <div className="p-4">
          <Segmented
            label={t("set.warn")}
            value={warnAt}
            options={WARN_LEVELS.map((v) => ({ value: v as number, label: formatPct(v) }))}
            onChange={(v) => setPrefs({ warnAt: v })}
          />
          <p className="mt-2 text-[0.8125rem] text-ink-muted">{t("set.warnNote")}</p>
        </div>
        {orderCount > 0 && (
          <Row Icon={ArrowDownUp} label={t("set.order")} value={t("set.orderN", { n: orderCount })} onClick={() => setOrder(true)} />
        )}
        <Row Icon={Coins} label={t("set.payouts")} onClick={() => router.push("/payouts")} />
      </Group>

      <Group title={t("set.help")}>
        <Row Icon={CircleHelp} label={t("set.how")} onClick={() => setHow(true)} />
        <Row Icon={Play} label={t("set.guide")} onClick={() => router.push("/onboarding")} />
        <Row
          Icon={Headset}
          label={t("set.call")}
          onClick={() => {
            track("help_requested", { screen: "settings" });
            toast.success(t("help.toast"), { description: t("help.toastSub") });
          }}
        />
      </Group>

      <Group title={t("set.demo")}>
        <Row Icon={Pencil} label={t("elig.edit")} onClick={() => router.push("/eligibility")} />
        <Row Icon={ChartNoAxesColumn} label={t("an.title")} onClick={() => router.push("/analytics")} />
        <Row
          Icon={RotateCcw}
          label={t("more.reset")}
          danger
          onClick={() => {
            resetDemo();
            toast(t("more.resetDone"));
            router.push("/");
          }}
        />
        <p className="flex gap-3 p-4 text-[0.875rem] text-ink-muted">
          <Info aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 shrink-0" />
          {t("more.about")}
        </p>
      </Group>

      <HowItWorksSheet open={how} onOpenChange={setHow} />
      <SaleSheet open={order} onOpenChange={setOrder} fall={0} />
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-[0.9375rem] font-semibold text-ink-muted">{title}</h2>
      <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">{children}</div>
    </section>
  );
}

function Row({
  Icon,
  label,
  value,
  danger,
  onClick,
}: {
  Icon: LucideIcon;
  label: string;
  value?: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface-muted">
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${danger ? "bg-risk-tint text-risk" : "bg-primary-tint text-primary"}`}>
        <Icon aria-hidden size={19} strokeWidth={1.75} />
      </span>
      <span className={`min-w-0 flex-1 text-[0.9375rem] font-medium ${danger ? "text-risk" : ""}`}>{label}</span>
      {value && <span className="tabular shrink-0 text-[0.875rem] text-ink-muted">{value}</span>}
      {!danger && <ChevronRight aria-hidden size={18} className="shrink-0 text-ink-muted" />}
    </button>
  );
}
