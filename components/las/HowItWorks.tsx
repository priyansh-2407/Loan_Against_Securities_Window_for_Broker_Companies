"use client";
/**
 * "How this works": every demo assumption from config/defaults.ts, shown to the user.
 * Research: two respondents said trust comes from "not hiding any numbers".
 */
import { CONFIG } from "@/config/defaults";
import { fallAtFullLimit, formatINR, formatPct, type AssetKind } from "@/lib/engine";
import { useT, type Key } from "@/lib/i18n";
import { Button } from "./Button";
import { Sheet } from "./Sheet";

const KINDS: AssetKind[] = ["equity_mf", "liquid_mf", "debt_mf", "share", "etf", "reit", "invit", "fno", "commodity_etf"];

export function HowItWorksSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useT();
  const rows: [Key, string][] = [
    ["hiw.rate", t("hiw.rateValue", { rate: formatPct(CONFIG.annualRate, 1) })],
    ["hiw.monthly", t("hiw.monthlyValue")],
    ["hiw.term", t("hiw.termValue", { n: CONFIG.termMonths })],
    ["hiw.fee", t("hiw.feeValue", { fee: formatINR(CONFIG.processingFee) })],
    ["hiw.cushion", t("hiw.cushionValue")],
    ["hiw.alerts", t("hiw.alertsValue", { amber: formatPct(CONFIG.alert.amber), red: formatPct(CONFIG.alert.red) })],
    ["hiw.payouts", t("hiw.payoutsValue")],
    ["hiw.cure", t("hiw.cureValue", { days: CONFIG.cureDays })],
  ];
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("hiw.title")} description={t("hiw.intro")}>
      <h3 className="text-[0.9375rem] font-semibold">{t("hiw.ltvHead")}</h3>
      <dl className="mt-2 divide-y divide-border rounded-xl border border-border">
        {KINDS.map((k) => (
          <div key={k} className="px-3.5 py-2.5">
            <dt className="text-[0.9375rem] font-medium">{t(`kind.${k}` as Key)}</dt>
            <dd className="tabular text-pretty text-[0.875rem] text-ink-muted">
              {CONFIG.ltv[k]
                ? t("hiw.lendLine", {
                    lend: formatPct(CONFIG.ltv[k]),
                    call: formatPct(CONFIG.callLtv[k], CONFIG.callLtv[k] * 100 % 1 ? 1 : 0),
                    fall: formatPct(fallAtFullLimit(k)),
                    cap: formatPct(CONFIG.rbiCap[k]),
                  })
                : t("elig.notEligible")}
              {CONFIG.callLtv[k] > CONFIG.rbiCap[k] && CONFIG.rbiCap[k] > 0 && (
                <span className="mt-1 block rounded-lg bg-watch-tint px-2 py-1.5 text-[0.8125rem] text-watch">{t("hiw.sharesNote")}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[0.8125rem] text-ink-muted">{t("hiw.source")}</p>
      <dl className="mt-4 flex flex-col gap-3">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-[0.9375rem] font-semibold">{t(k)}</dt>
            <dd className="text-[0.9375rem] text-ink-muted">{v}</dd>
          </div>
        ))}
      </dl>
      <Button className="mt-5" onClick={() => onOpenChange(false)}>
        {t("hiw.close")}
      </Button>
    </Sheet>
  );
}
