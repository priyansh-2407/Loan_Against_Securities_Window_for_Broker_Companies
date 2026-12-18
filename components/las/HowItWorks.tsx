"use client";
/**
 * "How this works": every demo assumption from config/defaults.ts, shown to the user.
 * Research: two respondents said trust comes from "not hiding any numbers".
 */
import { CONFIG } from "@/config/defaults";
import { formatINR, formatPct, type AssetKind } from "@/lib/engine";
import { useT, type Key } from "@/lib/i18n";
import { Button } from "./Button";
import { Sheet } from "./Sheet";

const KINDS: AssetKind[] = ["equity_mf", "liquid_mf", "debt_mf", "share", "etf", "reit", "invit", "fno", "commodity_etf"];

export function HowItWorksSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useT();
  const rows: [Key, string][] = [
    ["hiw.rate", t("hiw.rateValue", { rate: formatPct(CONFIG.annualRate, 1) })],
    ["hiw.fee", t("hiw.feeValue", { fee: formatINR(CONFIG.processingFee) })],
    ["hiw.alerts", t("hiw.alertsValue", { amber: formatPct(CONFIG.alert.amber), red: formatPct(CONFIG.alert.red) })],
    ["hiw.cure", t("hiw.cureValue", { days: CONFIG.cureDays })],
  ];
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("hiw.title")} description={t("hiw.intro")}>
      <h3 className="text-[15px] font-semibold">{t("hiw.ltvHead")}</h3>
      <dl className="mt-2 divide-y divide-border rounded-xl border border-border">
        {KINDS.map((k) => (
          <div key={k} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[15px]">
            <dt className="min-w-0">{t(`kind.${k}` as Key)}</dt>
            <dd className={`tabular shrink-0 font-medium ${CONFIG.ltv[k] ? "" : "text-ink-muted"}`}>
              {CONFIG.ltv[k] ? formatPct(CONFIG.ltv[k]) : t("elig.notEligible")}
            </dd>
          </div>
        ))}
      </dl>
      <dl className="mt-4 flex flex-col gap-3">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-[15px] font-semibold">{t(k)}</dt>
            <dd className="text-[15px] text-ink-muted">{v}</dd>
          </div>
        ))}
      </dl>
      <Button className="mt-5" onClick={() => onOpenChange(false)}>
        {t("hiw.close")}
      </Button>
    </Sheet>
  );
}
