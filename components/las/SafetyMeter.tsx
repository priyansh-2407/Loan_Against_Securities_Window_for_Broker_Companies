"use client";
/**
 * The safety meter: one dial that answers "how far can markets fall before I must act?"
 * The arc runs from no fall (left) to a 50% fall (right). Its zones are worked out for THIS
 * loan by the engine (fallToCushion), so you can see where a margin call would start.
 * Drag the knob to pretend markets fell: the cushion, zone and ₹ loss follow your finger.
 * Research: 73% wanted a safety meter; only 27% knew what a 20% fall does.
 *
 * Gesture rules: 1:1 tracking with no transition while the finger is down; only the painted
 * arc and knob capture touch, so the page still scrolls from anywhere else on the card.
 */
import { OctagonAlert, RotateCcw, ShieldCheck, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { CONFIG } from "@/config/defaults";
import { cushion, cushionBand, fallToCushion, formatINR, formatPct, pledgedValue, stress, type Band } from "@/lib/engine";
import { useT, type Key } from "@/lib/i18n";
import { useApp, useLoanConfig } from "@/lib/state/store";

export const MAX_FALL = 50; // percent, the right end of the dial
const R = 82;
const C = 100;

const TONE: Record<Band, { pill: string; Icon: typeof ShieldCheck }> = {
  green: { pill: "bg-safe-tint text-safe", Icon: ShieldCheck },
  amber: { pill: "bg-watch-tint text-watch", Icon: TriangleAlert },
  red: { pill: "bg-risk-tint text-risk", Icon: OctagonAlert },
};

/** Point on the dial for a position 0 (left) … 1 (right). */
const at = (p: number) => {
  const a = Math.PI * (1 - p);
  return `${(C + R * Math.cos(a)).toFixed(2)} ${(C - R * Math.sin(a)).toFixed(2)}`;
};
const arc = (from: number, to: number) => `M ${at(from)} A ${R} ${R} 0 0 1 ${at(to)}`;

export function SafetyMeter({
  drawn,
  callLim,
  fallPct,
  onFall,
}: {
  drawn: number;
  callLim: number;
  /** Pretend fall in whole percent, shared with the holding-by-holding view. */
  fallPct: number;
  onFall: (pct: number) => void;
}) {
  const t = useT();
  const cfg = useLoanConfig();
  const holdings = useApp((s) => s.holdings);
  const pledgedIds = useApp((s) => s.loan.pledgedIds);
  const svg = useRef<SVGSVGElement>(null);
  // Exact finger position while dragging; whole percents drive the numbers.
  const [drag, setDrag] = useState<number | null>(null);

  const owes = drawn > 0;
  const today = cushion(drawn, callLim);
  const s = stress(holdings, pledgedIds, drawn, { fall: fallPct / 100 }, cfg);
  const now = owes ? s.cushionAfter : 1;
  const band = cushionBand(now);
  const pct = formatPct(Math.max(0, now));
  const label = now < 0 ? t("meter.call") : t(`wd.band.${band}` as Key);
  const { pill, Icon } = TONE[band];
  const knob = (drag ?? fallPct) / MAX_FALL;
  const lost = pledgedValue(holdings, pledgedIds) - pledgedValue(s.holdingsAfter, pledgedIds);

  // Where each zone ends on the dial, 0…1.
  const pos = (target: number) => Math.min(1, (fallToCushion(today, target) * 100) / MAX_FALL);
  const edges = owes ? [0, pos(CONFIG.band.green), pos(CONFIG.band.amber), pos(0), 1] : [0, 1, 1, 1, 1];
  // The margin-call zone is striped: it must look like the worst place to be, with or without colour.
  const zones = ["var(--safe)", "var(--watch)", "var(--risk)", "url(#call-stripes)"];
  const callAt = fallToCushion(today, 0);

  const follow = (e: React.PointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    const k = 200 / box.width;
    const x = (e.clientX - box.left) * k - C;
    const y = C - (e.clientY - box.top) * k;
    const p = y <= 0 ? (x < 0 ? 0 : 1) : 1 - Math.atan2(y, x) / Math.PI;
    setDrag(p * MAX_FALL);
    const next = Math.round(p * MAX_FALL);
    if (next !== fallPct) onFall(next);
  };
  const handlers = owes
    ? {
        onPointerDown: (e: React.PointerEvent) => {
          if (drag !== null) return; // ignore a second finger
          e.currentTarget.setPointerCapture(e.pointerId);
          follow(e);
        },
        onPointerMove: (e: React.PointerEvent) => drag !== null && follow(e),
        onPointerUp: () => setDrag(null),
        onPointerCancel: () => setDrag(null),
      }
    : {};

  const onKey = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
    const to = e.key === "Home" ? 0 : e.key === "End" ? MAX_FALL : step ? fallPct + step : null;
    if (to === null) return;
    e.preventDefault();
    onFall(Math.min(MAX_FALL, Math.max(0, to)));
  };

  const message = !owes
    ? t("meter.noLoan")
    : fallPct === 0
      ? now < 0
        ? t("wd.msg.over")
        : now < 0.005
          ? t("wd.msg.edge")
          : t(`wd.msg.${band}` as Key, { pct })
      : s.tierAfter === "margin_call"
        ? t("whatif.call", { amount: formatINR(s.shortfall) })
        : t(`whatif.${s.tierAfter === "none" ? "ok" : s.tierAfter}` as Key, { warn: formatPct(cfg.alert.amber) });

  return (
    <div className="flex flex-col items-center">
      <p className="text-[0.9375rem] font-medium">
        {fallPct > 0 ? t("meter.if", { pct: `${fallPct}%` }) : t("wd.cushion")}
      </p>
      <div className="relative mt-3 w-full max-w-80">
        <svg ref={svg} viewBox="0 0 200 116" className="w-full select-none overflow-visible">
          <defs>
            <pattern id="call-stripes" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="7" height="7" fill="var(--risk-tint)" />
              <rect width="3.5" height="7" fill="var(--risk)" />
            </pattern>
          </defs>
          {zones.map((colour, i) => {
            const [from, to] = [edges[i], edges[i + 1]];
            return to - from > 0.004 ? (
              <path key={colour} d={arc(from, to)} fill="none" stroke={colour} strokeWidth="15" strokeLinecap={from === 0 || to === 1 ? "round" : "butt"} />
            ) : null;
          })}
          {/* Thin gaps, so zones read as separate without relying on colour. */}
          {edges.slice(1, 4).map((p, i) =>
            p > 0.02 && p < 0.98 ? (
              <line key={i} x1="10" y1={C} x2="26" y2={C} stroke="var(--hero)" strokeWidth="2.5" transform={`rotate(${p * 180} ${C} ${C})`} />
            ) : null,
          )}
          {/* Wide invisible track: easy to grab anywhere on the arc. */}
          <path d={arc(0, 1)} fill="none" stroke="transparent" strokeWidth="40" style={{ touchAction: "none", cursor: owes ? "grab" : "default" }} {...handlers} />
          {owes && (
            <g
              role="slider"
              tabIndex={0}
              aria-label={t("meter.slider")}
              aria-valuemin={0}
              aria-valuemax={MAX_FALL}
              aria-valuenow={fallPct}
              aria-valuetext={t("meter.valueText", { fall: `${fallPct}%`, pct, band: label })}
              onKeyDown={onKey}
              className={`meter-knob ${drag === null ? "meter-return" : ""}`}
              style={{ transform: `rotate(${knob * 180}deg)`, transformOrigin: `${C}px ${C}px`, touchAction: "none" }}
              {...handlers}
            >
              <circle cx={C - R} cy={C} r="22" fill="transparent" />
              <circle cx={C - R} cy={C} r="17" className="meter-focus" fill="none" stroke="var(--primary)" strokeWidth="3" />
              <circle cx={C - R} cy={C} r="12.5" fill="var(--card)" stroke="var(--hero-ink)" strokeWidth="3.5" />
              <path d={`M${C - R - 4} ${C - 3}h8M${C - R - 4} ${C + 3}h8`} stroke="var(--hero-ink)" strokeWidth="2" strokeLinecap="round" />
            </g>
          )}
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center">
          <span className="tabular text-[2.625rem] font-semibold leading-none tracking-tight">{pct}</span>
          <span className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.875rem] font-semibold ${pill}`}>
            <Icon aria-hidden size={16} strokeWidth={2} />
            {label}
          </span>
        </div>
      </div>
      {owes && (
        <div className="tabular mt-1 flex w-full max-w-80 justify-between text-[0.8125rem] text-hero-muted">
          <span>{t("meter.start")}</span>
          <span>−{MAX_FALL}%</span>
        </div>
      )}
      <p aria-live="polite" className="mt-2 min-h-[2.75em] text-balance text-center text-[0.9375rem] leading-snug">
        {message}
      </p>
      {owes && fallPct > 0 ? (
        <>
          <p className="tabular text-center text-[0.875rem] text-hero-muted">{t("meter.loss", { amount: formatINR(lost) })}</p>
          <button
            type="button"
            onClick={() => onFall(0)}
            className="pressable mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[0.9375rem] font-medium text-primary"
          >
            <RotateCcw aria-hidden size={16} /> {t("meter.reset")}
          </button>
        </>
      ) : (
        owes && (
          <p className="tabular text-balance text-center text-[0.875rem] text-hero-muted">
            {callAt * 100 < MAX_FALL && `${t("meter.callAt")} `}
            {t("meter.hint")}
          </p>
        )
      )}
    </div>
  );
}
