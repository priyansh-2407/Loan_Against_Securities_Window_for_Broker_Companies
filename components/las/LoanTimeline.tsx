"use client";
/** "What happens next": today, then each date that matters with its ₹, soonest first. */
import { CalendarClock, CalendarSync, Coins, MapPin, Percent } from "lucide-react";
import { daysBetween, formatINR, upcomingEvents } from "@/lib/engine";
import { useFormatDate, useT } from "@/lib/i18n";
import { useApp, useCollateral } from "@/lib/state/store";

const ICON = { deadline: CalendarClock, interest: Percent, payout: Coins, renewal: CalendarSync } as const;

export function LoanTimeline() {
  const t = useT();
  const fmt = useFormatDate();
  const holdings = useCollateral();
  const loan = useApp((s) => s.loan);
  const clock = useApp((s) => s.clock);
  const events = upcomingEvents({ ...loan, holdings }, clock);
  if (events.length === 0) return null;

  const when = (date: string) => {
    const n = daysBetween(clock, date);
    return n <= 0 ? t("time.today") : n === 1 ? t("time.tomorrow") : t("time.inDays", { n });
  };
  const items = [
    { key: "today", Icon: MapPin, title: t("time.now", { amount: formatINR(loan.drawn) }), sub: fmt(clock), tone: "bg-primary text-on-primary" },
    ...events.map((e) => ({
      key: e.type,
      Icon: ICON[e.type],
      title:
        e.type === "deadline"
          ? t("time.deadline")
          : e.type === "renewal"
            ? t("time.renewal", { amount: formatINR(e.amount) })
            : e.type === "interest"
            ? t("time.interest", { amount: formatINR(e.amount) })
            : t(loan.payoutMode === "off" ? "time.payoutBank" : "time.payoutCredit", { amount: formatINR(e.amount) }),
      sub: `${fmt(e.date)} · ${when(e.date)}`,
      tone: e.type === "deadline" ? "bg-risk text-on-risk" : "bg-primary-tint text-primary",
    })),
  ];
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="text-[1.0625rem] font-semibold">{t("time.title")}</h2>
      <ol className="mt-3">
        {items.map(({ key, Icon, title, sub, tone }, i) => (
          <li key={key} className="relative flex gap-3 pb-4 last:pb-0">
            {i < items.length - 1 && <span aria-hidden className="absolute bottom-0 left-[1.1875rem] top-10 w-0.5 bg-border" />}
            <span className={`relative grid size-10 shrink-0 place-items-center rounded-full ${tone}`}>
              <Icon aria-hidden size={19} strokeWidth={1.9} />
            </span>
            <span className="min-w-0">
              <span className="block text-[0.9375rem] font-medium leading-snug">{title}</span>
              <span className="tabular block text-[0.8125rem] text-ink-muted">{sub}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
