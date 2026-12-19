"use client";
/**
 * Live safety cushion (F4, reused on the dashboard).
 * The bar fills with how much of the limit is used; colour AND a text label say the band,
 * so meaning never rests on colour alone. Thresholds come from useLoanConfig (40% / 15%).
 * `limit` is the MARGIN-CALL limit (Σ value × margin-call LTV): the bar's end is where a margin call starts.
 * Research: 47% would take more than they need; 27% understood what a 20% fall does.
 */
import { OctagonAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { useEffect, useRef } from "react";
import { cushion, cushionBand, formatINRShort, formatPct, type Band } from "@/lib/engine";
import { useT, type Key } from "@/lib/i18n";
import { useCrashFall, useLoanConfig } from "@/lib/state/store";

const TONE: Record<Band, { pill: string; fill: string; Icon: typeof ShieldCheck }> = {
  green: { pill: "bg-safe-tint text-safe", fill: "bg-safe", Icon: ShieldCheck },
  amber: { pill: "bg-watch-tint text-watch", fill: "bg-watch", Icon: TriangleAlert },
  red: { pill: "bg-risk-tint text-risk", fill: "bg-risk", Icon: OctagonAlert },
};

export function CushionBar({ used, limit, compact = false }: { used: number; limit: number; compact?: boolean }) {
  const t = useT();
  const c = cushion(used, limit);
  const cfg = useLoanConfig();
  const fall = useCrashFall();
  const band = cushionBand(c, cfg);
  const over = used > limit;
  const fill = limit > 0 ? Math.min(1, Math.max(0, used / limit)) : 0;
  const pct = formatPct(Math.max(0, c));
  const label = t(`wd.band.${band}` as Key);
  const { pill, fill: fillTone, Icon } = TONE[band];

  // A light tap on phones that support it, only when the band changes (never per keystroke).
  const prev = useRef(band);
  useEffect(() => {
    if (prev.current !== band) {
      if (band === "red" && typeof navigator !== "undefined") navigator.vibrate?.(12);
      prev.current = band;
    }
  }, [band]);

  return (
    <section aria-label={t("wd.cushion")} className="flex flex-col">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[0.9375rem] font-medium">{t("wd.cushion")}</span>
        <span className={`tabular inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.875rem] font-semibold ${pill}`}>
          <Icon aria-hidden size={16} strokeWidth={2} />
          {pct} · {label}
        </span>
      </div>
      <div
        role="meter"
        aria-label={t("wd.cushion")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(Math.max(0, c) * 100)}
        aria-valuetext={`${pct}, ${label}`}
        className="relative mt-3 h-3 overflow-hidden rounded-full bg-surface-muted"
      >
        <div
          className={`cushion-fill absolute inset-0 origin-left ${fillTone}`}
          style={{ transform: `scaleX(${fill})` }}
        />
        {/* Band edges: where "watch" and "risky" begin. */}
        <span aria-hidden className="absolute inset-y-0 w-0.5 bg-card" style={{ left: `${(1 - cfg.band.green) * 100}%` }} />
        <span aria-hidden className="absolute inset-y-0 w-0.5 bg-card" style={{ left: `${(1 - cfg.band.amber) * 100}%` }} />
      </div>
      <div className="tabular mt-1.5 flex justify-between text-[0.8125rem] text-ink-muted">
        <span>₹0</span>
        <span>{t("wd.scale.limit", { amount: formatINRShort(limit) })}</span>
      </div>
      {!compact && (
        <p aria-live="polite" className="mt-2 text-[0.9375rem] leading-snug">
          {used <= 0
            ? t("wd.msg.empty")
            : over
              ? t("wd.msg.over")
              : c < 0.005
                ? t("wd.msg.edge")
                : t(`wd.msg.${band}` as Key, { pct })}
        </p>
      )}
      {/* Worked out from the borrower's own holdings on real 2020 prices; nothing shown without them.
          Not shown in red: "would have survived" next to "Risky" would blunt the warning. */}
      {!compact && used > 0 && fall !== null && band !== "red" && (
        <p className={`mt-1.5 text-[0.875rem] font-medium leading-snug ${c >= fall ? "text-safe" : "text-watch"}`}>
          {t(c >= fall ? "wd.crash.yes" : "wd.crash.no")}
        </p>
      )}
    </section>
  );
}
