"use client";
/**
 * Crash replay (F8): did the early warning help in the real 2020 crash?
 * A case study page for reviewers, not a borrower feature: 53% of interviewees feared losing their
 * investments, so a crash chart doesn't belong in their menus. All numbers come from crash2020().
 */
import { OctagonAlert, Pause, Play, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ButtonLink } from "@/components/las/Button";
import { Disclaimer } from "@/components/las/Chrome";
import { Segmented } from "@/components/las/Segmented";
import { CONFIG, WARN_LEVELS } from "@/config/defaults";
import { crash2020, DRAW_SHARES } from "@/lib/data/crash";
import { cushionBand, formatINR, formatINRShort, formatPct, type ReplayResult } from "@/lib/engine";
import { useFormatDate, useT, type Key } from "@/lib/i18n";
import { useApp } from "@/lib/state/store";

const RESULTS = new Map<number, ReplayResult>(DRAW_SHARES.map((s) => [s, crash2020(s)]));
const BY_LEVEL = WARN_LEVELS.map((amber) => ({
  amber,
  r: crash2020(0.9, { ...CONFIG, alert: { ...CONFIG.alert, amber } }),
}));

export function CrashReplay() {
  const t = useT();
  const fmt = useFormatDate();
  const [share, setShare] = useState<number>(0.9);
  const r = RESULTS.get(share)!;
  const last = r.days.length - 1;
  const [day, setDay] = useState(last);
  const [playing, setPlaying] = useState(false);

  // About 7 seconds for the four months. Starts only when asked.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setDay((d) => Math.min(last, d + 1)), 85);
    return () => clearInterval(id);
  }, [playing, last]);
  const running = playing && day < last;

  const ninety = RESULTS.get(0.9)!;
  const fall = 1 - Math.min(...r.days.map((d) => d.value)) / r.days[0].value;
  // Lead with the unbroken warning: an alert that switched off again isn't notice you could rely on.
  const broken = r.steadyFrom !== r.warnDate;
  const [title, sub] =
    r.callDate && r.warnDate
      ? [
          t(broken ? "rp.daysSteady" : "rp.days", { n: r.steadyDays! }),
          broken
            ? t("rp.steady", { first: fmt(r.warnDate), date: fmt(r.steadyFrom!), call: fmt(r.callDate) })
            : t("rp.daysSub", { warn: fmt(r.warnDate), call: fmt(r.callDate) }),
        ]
      : r.warnDate
        ? [t("rp.nocall"), t("rp.nocallSub", { warn: fmt(r.warnDate) })]
        : [t("rp.none"), t("rp.noneSub", { date: fmt(r.worst.date), pct: formatPct(r.worst.cushion) })];
  const d = r.days[day];
  const readout: [string, string][] = [
    [t("rp.value"), formatINRShort(d.value)],
    [t("rp.loan"), formatPct(d.ltv)],
    [t("rp.cushion"), d.cushion < 0 ? t("meter.call") : `${formatPct(d.cushion)} · ${t(`wd.band.${cushionBand(d.cushion)}` as Key)}`],
  ];

  return (
    <main className="flex flex-1 flex-col gap-6 px-5 pb-6 pt-[calc(24px+var(--safe-top))]">
      <header>
        <p className="text-[0.875rem] font-semibold text-primary">{t("rp.eyebrow")}</p>
        <h1 className="mt-1 text-balance text-[1.625rem] font-semibold leading-tight">{t("rp.title")}</h1>
        <p className="mt-2 text-pretty text-[0.9375rem] text-ink-muted">{t("rp.intro")}</p>
      </header>

      <Segmented label={t("rp.draw")} value={share} options={DRAW_SHARES.map((s) => ({ value: s as number, label: formatPct(s) }))} onChange={setShare} />

      <section aria-live="polite" className="rounded-2xl bg-hero p-5 text-hero-ink">
        <h2 className="tabular text-[1.75rem] font-semibold leading-tight">{title}</h2>
        <p className="mt-1 text-pretty text-[0.9375rem]">{sub}</p>
        {r.callDate && r.ifActed && (
          <p className="tabular mt-3 border-t border-hero-track pt-3 text-pretty text-[0.9375rem] font-medium">
            {r.ifActed.callDate
              ? t("rp.actedLate", { amount: formatINR(r.ifActed.repay), date: fmt(r.ifActed.callDate) })
              : t("rp.acted", { amount: formatINR(r.ifActed.repay) })}
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[1.0625rem] font-semibold">{t("rp.chart")}</h2>
            <p className="tabular text-[0.875rem] text-ink-muted">{fmt(d.date)}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!running && day >= last) setDay(0);
              setPlaying(!running);
            }}
            className="pressable flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-[0.9375rem] font-medium text-on-primary"
          >
            {running ? <Pause aria-hidden size={16} fill="currentColor" /> : <Play aria-hidden size={16} fill="currentColor" />}
            {t(running ? "rp.pause" : "rp.play")}
          </button>
        </div>
        <dl className="tabular mt-2 grid grid-cols-3 gap-2">
          {readout.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[0.8125rem] text-ink-muted">{k}</dt>
              <dd className="text-[0.9375rem] font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <Chart
          r={r}
          day={day}
          onDay={(i) => {
            setPlaying(false);
            setDay(i);
          }}
        />
        <input
          type="range"
          min={0}
          max={last}
          value={day}
          aria-label={t("rp.scrub")}
          aria-valuetext={`${fmt(d.date)}, ${t("rp.loan")} ${formatPct(d.ltv)}`}
          onChange={(e) => {
            setPlaying(false);
            setDay(Number(e.target.value));
          }}
          className="range h-11 w-full"
        />
        <ul className="flex flex-col gap-1.5 text-[0.875rem]">
          <li className="flex items-center gap-2">
            <TriangleAlert aria-hidden size={17} className="shrink-0 text-watch" />
            {t("rp.key.warn", { date: r.warnDate ? fmt(r.warnDate) : t("rp.key.never") })}
          </li>
          <li className="flex items-center gap-2">
            <OctagonAlert aria-hidden size={17} className="shrink-0 text-risk" />
            {t("rp.key.call", { date: r.callDate ? fmt(r.callDate) : t("rp.key.never") })}
          </li>
        </ul>
        <details className="mt-3 border-t border-border">
          <summary className="flex min-h-11 cursor-pointer items-center text-[0.9375rem] font-medium text-primary">{t("rp.table")}</summary>
          <div className="max-h-72 overflow-y-auto overscroll-contain">
            <Table
              head={[t("rp.date"), t("rp.value"), t("rp.loan"), t("rp.cushion")]}
              rows={r.days.map((x) => [fmt(x.date), formatINRShort(x.value), formatPct(x.ltv, 1), `${x.cushion < 0 ? "−" : ""}${formatPct(Math.abs(x.cushion), 1)}`])}
            />
          </div>
        </details>
      </section>

      <section>
        <h2 className="mb-2 text-[1.0625rem] font-semibold">{t("rp.compare")}</h2>
        <div className="rounded-2xl border border-border bg-card px-4 py-1">
          <Table
            head={[t("rp.col.draw"), t("rp.col.warn"), t("rp.col.call"), t("rp.col.days")]}
            rows={DRAW_SHARES.map((s) => {
              const x = RESULTS.get(s)!;
              return [
                formatPct(s),
                // The start of the unbroken warning, matching the headline.
                x.warnDate ? fmt(x.steadyFrom ?? x.warnDate) : t("rp.never"),
                x.callDate ? fmt(x.callDate) : t("rp.never"),
                x.steadyDays === null ? "–" : t("rp.nDays", { n: x.steadyDays }),
              ];
            })}
          />
        </div>
      </section>

      <section>
        <h2 className="text-[1.0625rem] font-semibold">{t("rp.learn")}</h2>
        <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5 text-[0.9375rem] marker:font-semibold marker:text-primary">
          <li>{t("rp.learn1", { fall: formatPct(fall) })}</li>
          <li>{t("rp.learn2", { n: ninety.advanceDays! })}</li>
          <li>{t("rp.learn3")}</li>
        </ol>
      </section>

      <section>
        <h2 className="text-[1.0625rem] font-semibold">{t("rp.level")}</h2>
        <p className="mb-2 text-[0.9375rem] text-ink-muted">{t("rp.levelBody")}</p>
        <dl className="tabular divide-y divide-border rounded-2xl border border-border bg-card px-4 text-[0.9375rem]">
          {BY_LEVEL.map(({ amber, r: x }) => (
            <div key={amber} className="flex justify-between gap-3 py-3">
              <dt>{t("rp.levelRow", { pct: formatPct(amber) })}</dt>
              <dd className="font-semibold">{t("rp.nDays", { n: x.advanceDays! })}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-pretty text-[0.875rem] text-ink-muted">{t("rp.levelNote")}</p>
      </section>

      <section>
        <h2 className="text-[1.0625rem] font-semibold">{t("rp.limits")}</h2>
        <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[0.875rem] text-ink-muted">
          {(["rp.limit1", "rp.limit2", "rp.limit3", "rp.sources"] as const).map((k) => (
            <li key={k}>{t(k)}</li>
          ))}
        </ul>
      </section>

      <ButtonLink href="/" variant="secondary">
        {t("rp.open")}
      </ButtonLink>
      <Disclaimer />
    </main>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <table className="tabular w-full text-[0.875rem]">
      <thead>
        <tr className="border-b border-border text-ink-muted">
          {head.map((h, i) => (
            <th key={h} scope="col" className={`py-2.5 pr-2 align-bottom font-medium last:pr-0 ${i === head.length - 1 ? "text-right" : "text-left"}`}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row) => (
          <tr key={row[0]}>
            {row.map((c, i) => (
              <td key={i} className={`py-2.5 pr-2 last:pr-0 ${i === 0 ? "font-semibold" : ""} ${i === row.length - 1 ? "text-right font-semibold" : ""}`}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* Chart geometry, in SVG units (about 1:1 with px on a 390px phone). */
const W = 320;
const H = 214;
const L = 32;
const RIGHT = W - 4;
const TOP = 10;
const BOTTOM = H - 22;
// One fixed scale for every loan size, so switching between them compares honestly.
const Y0 = 0.2;
const Y1 = 0.8;
const y = (v: number) => BOTTOM - ((v - Y0) / (Y1 - Y0)) * (BOTTOM - TOP);

function Chart({ r, day, onDay }: { r: ReplayResult; day: number; onDay: (i: number) => void }) {
  const t = useT();
  const lang = useApp((s) => s.lang);
  const n = r.days.length - 1;
  const x = (i: number) => L + (i / n) * (RIGHT - L);
  const path = (f: (i: number) => number, to: number) =>
    r.days.slice(0, to + 1).map((_, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${f(i).toFixed(1)}`).join("");
  const { call, warn } = useMemo(() => {
    const warnAt = 1 - CONFIG.alert.amber;
    return { call: r.days.map((d) => d.callLtv), warn: r.days.map((d) => d.callLtv * warnAt) };
  }, [r]);
  const months = r.days.flatMap((d, i) => (i === 0 || d.date.slice(0, 7) !== r.days[i - 1].date.slice(0, 7) ? [{ i, d: d.date }] : []));
  const iWarn = r.days.findIndex((d) => d.date === r.warnDate);
  const iCall = r.days.findIndex((d) => d.date === r.callDate);
  const now = r.days[day];
  const month = new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { month: "short", timeZone: "UTC" });

  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType !== "mouse" && e.buttons === 0) return;
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    onDay(Math.min(n, Math.max(0, Math.round(((px - L) / (RIGHT - L)) * n))));
  };

  return (
    <svg
      role="img"
      aria-label={t("rp.chart")}
      viewBox={`0 0 ${W} ${H}`}
      className="mt-3 w-full select-none"
      style={{ touchAction: "pan-y" }}
      onPointerDown={pick}
      onPointerMove={pick}
    >
      {[0.2, 0.4, 0.6, 0.8].map((v) => (
        <g key={v}>
          <line x1={L} x2={RIGHT} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth="1" />
          <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11.5" fill="var(--ink-muted)">
            {Math.round(v * 100)}%
          </text>
        </g>
      ))}
      {months.map(({ i, d }) => (
        <text key={d} x={x(i)} y={H - 5} fontSize="11.5" fill="var(--ink-muted)">
          {month.format(new Date(d))}
        </text>
      ))}

      <path d={path((i) => y(call[i]), n)} fill="none" stroke="var(--risk)" strokeWidth="2" />
      <path d={path((i) => y(warn[i]), n)} fill="none" stroke="var(--watch)" strokeWidth="1.5" strokeDasharray="5 4" />
      <text x={L + 4} y={y(call[0]) - 7} fontSize="12" fontWeight="600" fill="var(--ink)">
        {t("rp.line.call")}
      </text>
      <text x={L + 4} y={y(warn[0]) - 6} fontSize="12" fontWeight="600" fill="var(--ink)">
        {t("rp.line.warn")}
      </text>

      <line x1={x(day)} x2={x(day)} y1={TOP} y2={BOTTOM} stroke="var(--ink-muted)" strokeWidth="1" opacity=".6" />
      <path d={path((i) => y(r.days[i].ltv), day)} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(day)} cy={y(now.ltv)} r="5" fill="var(--primary)" stroke="var(--card)" strokeWidth="2" />

      {/* Different shapes as well as colours: triangle = warning, octagon = margin call. */}
      {iWarn >= 0 && day >= iWarn && (
        <path transform={`translate(${x(iWarn)} ${y(r.days[iWarn].ltv)})`} d="M0-8 8 6H-8Z" fill="var(--watch)" stroke="var(--card)" strokeWidth="2" strokeLinejoin="round" />
      )}
      {iCall >= 0 && day >= iCall && (
        <path transform={`translate(${x(iCall)} ${y(r.days[iCall].ltv)})`} d="M-3-7H3L7-3V3L3 7H-3L-7 3V-3Z" fill="var(--risk)" stroke="var(--card)" strokeWidth="2" strokeLinejoin="round" />
      )}
    </svg>
  );
}
