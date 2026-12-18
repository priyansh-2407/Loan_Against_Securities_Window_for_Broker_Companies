"use client";
import { Hydrated } from "@/components/las/Providers";
/**
 * Home / portfolio. Surfaces the borrow offer next to the holdings, because 47%
 * of interviewees didn't know borrowing against investments was possible (RESEARCH Q6).
 */
import { ArrowRight, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { LangToggle } from "@/components/las/Chrome";
import { HoldingAvatar, useHoldingName } from "@/components/las/Holding";
import { eligibleLimit, formatINR, holdingValue, isEligible } from "@/lib/engine";
import { useT } from "@/lib/i18n";
import { useApp } from "@/lib/state/store";

function HomeContent() {
  const t = useT();
  const name = useHoldingName();
  const holdings = useApp((s) => s.holdings);
  const tutorial = useApp((s) => s.tutorial);
  const track = useApp((s) => s.track);

  const total = holdings.reduce((a, h) => a + holdingValue(h), 0);
  const limit = eligibleLimit(
    holdings,
    holdings.filter((h) => isEligible(h)).map((h) => h.id),
  );

  useEffect(() => {
    // Log the offer once per demo session (not on every remount or edit), only if one was shown.
    const { events, session } = useApp.getState();
    if (limit > 0 && !events.some((e) => e.name === "offer_seen" && e.session === session)) {
      track("offer_seen", { limit: Math.round(limit) });
    }
  }, [limit, track]);

  return (
    <div className="enter flex flex-col gap-5 px-5 pb-2 pt-3">
      <header className="flex min-h-14 items-center justify-between gap-3">
        <p className="text-[15px] text-ink-muted">{t("home.greeting")}</p>
        <LangToggle />
      </header>

      <section aria-labelledby="value-label">
        <p id="value-label" className="text-[15px] text-ink-muted">
          {t("home.value")}
        </p>
        <p className="tabular text-[40px] font-semibold leading-tight tracking-tight">{formatINR(total)}</p>
      </section>

      {limit > 0 && (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
          <p className="flex items-center gap-1.5 text-[14px] font-medium text-safe">
            <ShieldCheck aria-hidden size={16} strokeWidth={2} />
            {t("home.offer.eyebrow")}
          </p>
          <h2 className="mt-2 text-balance text-[20px] font-semibold leading-snug">
            {t("home.offer.title", { limit: formatINR(limit) })}
          </h2>
          <p className="mt-1.5 text-[15px] text-ink-muted">{t("home.offer.body")}</p>
          <Link
            href={tutorial ? "/eligibility" : "/onboarding"}
            onClick={() => track("borrow_tapped", { from: "home_offer" })}
            className="pressable mt-4 flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-primary px-5 text-[17px] font-medium text-white active:bg-primary-press"
          >
            {tutorial ? t("home.offer.ctaReturning") : t("home.offer.cta")}
            <ArrowRight aria-hidden size={18} />
          </Link>
        </section>
      )}

      <section aria-labelledby="holdings-h">
        <h2 id="holdings-h" className="mb-2 text-[17px] font-semibold">
          {t("home.holdings")}
        </h2>
        {holdings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-5 py-8 text-center">
            <p className="text-[17px] font-semibold">{t("home.empty.title")}</p>
            <p className="mx-auto mt-1 max-w-72 text-[15px] text-ink-muted">{t("home.empty.body")}</p>
          </div>
        ) : (
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
            {holdings.map((h) => {
              const eligible = isEligible(h);
              const units = h.units.toLocaleString("en-IN");
              return (
                <li key={h.id} className="flex items-center gap-3 px-4 py-3">
                  <HoldingAvatar h={h} />
                  <div className="min-w-0 flex-1">
                    {/* Two lines: long scheme names differ at the end (plan, option), so don't cut to one. */}
                    <p className="line-clamp-2 text-[15px] font-medium leading-snug" title={name(h)}>
                      {name(h)}
                    </p>
                    <p className="tabular text-[13px] text-ink-muted">
                      {t(h.units === 1 ? "home.unit" : "home.units", { units })}
                      {!eligible && h.price > 0 && ` · ${t("home.notEligibleNote")}`}
                    </p>
                  </div>
                  <p className="tabular shrink-0 text-right text-[15px] font-medium">
                    {h.price > 0 ? (
                      formatINR(holdingValue(h))
                    ) : (
                      <span className="text-[13px] font-normal text-ink-muted">{t("home.notEligible")}</span>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function Home() {
  return (
    <Hydrated>
      <HomeContent />
    </Hydrated>
  );
}
