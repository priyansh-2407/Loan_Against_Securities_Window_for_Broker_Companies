"use client";
/**
 * F9. Product analytics, for the product team and case study reviewers (opened from Settings → Demo).
 * Everything comes from the event log in this browser; nothing is sent anywhere. Counts are always
 * shown as "x of y", because a percentage of two or three people is misleading.
 */
import { FlaskConical, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FlowBar } from "@/components/las/Chrome";
import { Hydrated } from "@/components/las/Providers";
import { Segmented } from "@/components/las/Segmented";
import { FUNNEL_STAGES, funnel, funnelBase, guardrails, guidanceImpact, SAFE_DAYS, stayedSafe, tappedToWithdrew } from "@/lib/analytics/metrics";
import { sampleEvents } from "@/lib/analytics/sample";
import { formatPct } from "@/lib/engine";
import { useT, type Key } from "@/lib/i18n";
import { useApp } from "@/lib/state/store";

const SAMPLE = sampleEvents();
const RECENT = 8;

export default function AnalyticsPage() {
  const router = useRouter();
  return (
    <>
      <FlowBar onBack={() => router.back()} />
      <main className="flex flex-1 flex-col">
        <Hydrated>
          <Analytics />
        </Hydrated>
      </main>
    </>
  );
}

function Analytics() {
  const t = useT();
  const own = useApp((s) => s.events);
  const clearAnalytics = useApp((s) => s.clearAnalytics);
  const [source, setSource] = useState<"own" | "sample">("own");
  const events = source === "own" ? own : SAMPLE;

  const base = funnelBase(events);
  const stages = funnel(events);
  const key = tappedToWithdrew(events);
  const star = stayedSafe(events);
  const { completed, skipped } = guidanceImpact(events);
  const g = guardrails(events);
  /** "3 of 4 (75%)", or a dash when there's nobody to count. */
  const of = (n: number, total: number) => (total ? t("an.of", { n, total, pct: formatPct(n / total) }) : "–");

  return (
    <div className="enter flex flex-col gap-6 px-5 pb-8 pt-2">
      <header>
        <h1 className="text-[1.5rem] font-semibold leading-tight">{t("an.title")}</h1>
        <p className="mt-1 text-pretty text-[0.9375rem] text-ink-muted">{t("an.intro")}</p>
      </header>

      <Segmented
        label={t("an.source")}
        hideLabel
        value={source}
        options={[
          { value: "own", label: t("an.own") },
          { value: "sample", label: t("an.sample") },
        ]}
        onChange={setSource}
      />
      {source === "sample" && (
        <p className="-mt-3 flex gap-2.5 rounded-xl bg-watch-tint px-3 py-2.5 text-[0.875rem] font-medium text-watch">
          <FlaskConical aria-hidden size={18} className="mt-0.5 shrink-0" />
          {t("an.sampleNote")}
        </p>
      )}

      {base === 0 ? (
        <section className="rounded-2xl border border-dashed border-border px-5 py-8 text-center">
          <h2 className="text-[1.0625rem] font-semibold">{t("an.empty.title")}</h2>
          <p className="mx-auto mt-1 max-w-72 text-[0.9375rem] text-ink-muted">{t("an.empty.body")}</p>
        </section>
      ) : (
        <>
          <section className="rounded-2xl bg-hero p-5 text-hero-ink">
            <h2 className="text-[0.9375rem] text-hero-muted">{t("an.star")}</h2>
            <p className="tabular mt-1 text-[1.75rem] font-semibold leading-tight">
              {star.judged ? of(star.safe, star.judged) : t(star.borrowers ? "an.tooEarly" : "an.noBorrowers")}
            </p>
            {star.borrowers > 0 && (
              <p className="tabular mt-1 text-[0.9375rem] font-medium">
                {t("an.starRest", { early: star.tooEarly, open: star.openCalls, n: SAFE_DAYS })}
              </p>
            )}
            <p className="mt-1 text-pretty text-[0.875rem]">{t("an.starNote", { n: SAFE_DAYS })}</p>
          </section>

          <Section title={t("an.funnel")} note={t("an.funnelNote")}>
            <ol className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              {FUNNEL_STAGES.map((s) => (
                <li key={s}>
                  <p className="flex items-baseline justify-between gap-3 text-[0.9375rem]">
                    <span className="font-medium">{t(`an.stage.${s}` as Key)}</span>
                    <span className="tabular shrink-0 text-[0.875rem] text-ink-muted">{of(stages[s], base)}</span>
                  </p>
                  <span aria-hidden className="mt-1.5 block h-2.5 rounded-full bg-surface-muted">
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${(stages[s] / base) * 100}%` }} />
                  </span>
                </li>
              ))}
              <li className="flex items-baseline justify-between gap-3 border-t border-border pt-3 text-[0.9375rem]">
                <span className="font-semibold">{t("an.key")}</span>
                <span className="tabular shrink-0 font-semibold">{of(key.withdrew, key.tapped)}</span>
              </li>
            </ol>
          </Section>

          <Section title={t("an.guide")} note={t("an.guideNote")}>
            <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <table className="tabular w-full text-left text-[0.875rem]">
              <thead>
                <tr className="text-ink-muted">
                  <td className="p-3" />
                  <th scope="col" className="p-3 font-medium">{t("an.completed")}</th>
                  <th scope="col" className="p-3 font-medium">{t("an.skipped")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border border-t border-border">
                {(
                  [
                    ["an.withdrew", completed.withdrew, completed.sessions, skipped.withdrew, skipped.sessions],
                    ["an.correct", completed.correct, completed.answered, skipped.correct, skipped.answered],
                  ] as const
                ).map(([k, a, an, b, bn]) => (
                  <tr key={k}>
                    <th scope="row" className="p-3 font-medium">{t(k)}</th>
                    <td className="p-3 font-semibold">{of(a, an)}</td>
                    <td className="p-3 font-semibold">{of(b, bn)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </Section>

          <Section title={t("an.guard")} note={t("an.guardNote")}>
            <dl className="tabular divide-y divide-border rounded-2xl border border-border bg-card px-4 text-[0.9375rem]">
              {(
                [
                  ["an.avgDraw", g.avgPctOfLimitDrawn === null ? "–" : formatPct(g.avgPctOfLimitDrawn)],
                  ["an.below15", of(g.below15, g.borrowers)],
                  ["an.acted", of(g.actedOnWarning, g.warned)],
                  ["an.calls", g.marginCallsPer100 === null ? "–" : String(Math.round(g.marginCallsPer100))],
                  ["an.forced", of(g.forcedSale, g.borrowers)],
                  ["an.help", String(g.helpRequests)],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-ink-muted">{t(k)}</dt>
                  <dd className="shrink-0 text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </Section>
        </>
      )}

      {source === "own" && own.length > 0 && (
        <Section title={t("an.log")} note={t("an.logNote")}>
          <ol className="divide-y divide-border rounded-2xl border border-border bg-card px-4">
            {own
              .slice(-RECENT)
              .reverse()
              .map((e, i) => (
                <li key={own.length - i} className="py-2.5">
                  <p className="font-mono text-[0.875rem] font-medium">{e.name}</p>
                  {e.props && Object.keys(e.props).length > 0 && (
                    <p className="break-words font-mono text-[0.75rem] text-ink-muted">
                      {Object.entries(e.props)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(" · ")}
                    </p>
                  )}
                </li>
              ))}
          </ol>
          <button
            type="button"
            onClick={() => {
              clearAnalytics();
              toast(t("an.cleared"));
            }}
            className="pressable mt-2 flex min-h-11 items-center gap-2 rounded-full px-3 text-[0.9375rem] font-medium text-risk active:bg-risk-tint"
          >
            <Trash2 aria-hidden size={17} /> {t("an.clear")}
          </button>
        </Section>
      )}
    </div>
  );
}

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-[1.0625rem] font-semibold">{title}</h2>
      <p className="mb-2.5 text-pretty text-[0.875rem] text-ink-muted">{note}</p>
      {children}
    </section>
  );
}
