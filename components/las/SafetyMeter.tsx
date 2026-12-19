"use client";
/**
 * The safety dial: one reading of how safe the loan is today. The arc fills with the cushion,
 * with marks where "risky" ends (15%) and "safe" begins (40%). Trying out falls is a separate
 * job, done in the what-if card, so this is deliberately not a control.
 * Research: 73% wanted a safety meter.
 */
import { OctagonAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { cushion, cushionBand, formatPct, type Band } from "@/lib/engine";
import { useT, type Key } from "@/lib/i18n";
import { useLoanConfig } from "@/lib/state/store";

const R = 82;
const C = 100;

const TONE: Record<Band, { pill: string; stroke: string; Icon: typeof ShieldCheck }> = {
  green: { pill: "bg-safe-tint text-safe", stroke: "var(--safe)", Icon: ShieldCheck },
  amber: { pill: "bg-watch-tint text-watch", stroke: "var(--watch)", Icon: TriangleAlert },
  red: { pill: "bg-risk-tint text-risk", stroke: "var(--risk)", Icon: OctagonAlert },
};

export function SafetyMeter({ drawn, callLim, inCall }: { drawn: number; callLim: number; inCall: boolean }) {
  const t = useT();
  const owes = drawn > 0;
  const c = owes ? cushion(drawn, callLim) : 1;
  const shown = Math.min(1, Math.max(0, c));
  const cfg = useLoanConfig();
  const band = cushionBand(c, cfg);
  const pct = formatPct(shown);
  const { pill, stroke, Icon } = TONE[inCall ? "red" : band];
  const arc = `M ${C - R} ${C} A ${R} ${R} 0 0 1 ${C + R} ${C}`;
  const message = !owes
    ? t("meter.noLoan")
    : c < 0
      ? t("wd.msg.over")
      : inCall
        ? t("meter.notFixed")
      : c < 0.005
        ? t("wd.msg.edge")
        : t(`wd.msg.${band}` as Key, { pct });

  return (
    <div className="flex flex-col items-center">
      <p className="text-[0.9375rem] font-medium">{t("wd.cushion")}</p>
      <div className="relative mt-3 w-full max-w-72">
        <svg aria-hidden viewBox="0 0 200 110" className="w-full">
          <path d={arc} fill="none" stroke="var(--hero-track)" strokeWidth="15" strokeLinecap="round" />
          {shown > 0.005 && (
            <path d={arc} pathLength={1} fill="none" stroke={stroke} strokeWidth="15" strokeLinecap="round" strokeDasharray={`${shown} 2`} />
          )}
          {[cfg.band.amber, cfg.band.green].map((p) => (
            <line key={p} x1="9" y1={C} x2="27" y2={C} stroke="var(--hero)" strokeWidth="2.5" transform={`rotate(${p * 180} ${C} ${C})`} />
          ))}
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
          <span className="tabular text-[2.625rem] font-semibold leading-none tracking-tight">{pct}</span>
          <span className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.875rem] font-semibold ${pill}`}>
            <Icon aria-hidden size={16} strokeWidth={2} />
            {c < 0 || inCall ? t("meter.call") : t(`wd.band.${band}` as Key)}
          </span>
        </div>
      </div>
      <p className="mt-3 text-balance text-center text-[0.9375rem] leading-snug">{message}</p>
    </div>
  );
}
