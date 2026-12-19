"use client";
/**
 * Home / portfolio. Surfaces the borrow offer next to the holdings, because 47%
 * of interviewees didn't know borrowing against investments was possible (RESEARCH Q6).
 * The main card changes with the borrower's situation and always shows ONE next step:
 * offer → limit ready → loan healthy → early warning → margin call.
 */
import { Lock, ArrowRight, HandCoins, OctagonAlert, ShieldCheck, Sparkle, TriangleAlert, type LucideIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { ButtonLink } from "@/components/las/Button";
import { CushionBar } from "@/components/las/CushionBar";
import { HoldingAvatar, useHoldingColour, useHoldingName } from "@/components/las/Holding";
import { useLoanNumbers } from "@/components/las/LoanCards";
import { Hydrated } from "@/components/las/Providers";
import {
  alertTier,
  allocation,
  cushion,
  cushionBand,
  eligibleLimit,
  formatINR,
  formatPct,
  holdingGain,
  futuresMargin,
  holdingValue,
  investments,
  isEligible,
  portfolioGain,
  repayToSafe,
  pledgeSplit,
  formatLimit,
  formatShortfall,
} from "@/lib/engine";
import { useT, type Key } from "@/lib/i18n";
import { useApp, useLoanConfig } from "@/lib/state/store";

/** +₹2,000 (25.0%) or −₹1,000 (−25.0%) with a real minus sign. */
const signed = (n: number, text: string) => `${n < 0 ? "−" : "+"}${text}`;

function HomeContent() {
  const t = useT();
  const name = useHoldingName();
  const colour = useHoldingColour();
  const holdings = useApp((s) => s.holdings);
  const own = investments(holdings);
  const total = own.reduce((a, h) => a + holdingValue(h), 0);
  const gain = portfolioGain(holdings);
  const split = allocation(own);
  // Futures margin is a deposit for an open trade, not an investment: shown, but never added in.
  const futures = holdings.filter((h) => h.kind === "fno");
  const margin = futuresMargin(holdings);
  // Pledged units are still owned, so they stay in the total; this only says which part is locked.
  const pledgedUnits = useApp((s) => s.loan.pledgedUnits);
  const pledge = pledgeSplit(own, pledgedUnits);

  return (
    <div className="enter flex flex-col gap-4 px-5 pb-2 pt-5">
      <h1 className="text-[1.25rem] font-semibold">{t("home.greeting")}</h1>

      <section aria-labelledby="value-label" className="rounded-2xl bg-hero p-5 text-hero-ink">
        <p id="value-label" className="text-[0.9375rem] text-hero-muted">
          {t("home.value")}
        </p>
        <p className="tabular text-[2.5rem] font-semibold leading-tight tracking-tight">{formatINR(total)}</p>
        {total > 0 && (
          <p className="tabular text-[0.9375rem] font-medium">
            {t(gain.amount < 0 ? "home.loss" : "home.gain", { amount: `${gain.amount < 0 ? "" : "+"}${formatINR(Math.abs(gain.amount))}`, pct: formatPct(Math.abs(gain.pct), Math.abs(gain.pct) < 10 ? 1 : 0) })}
          </p>
        )}
        {split.length > 0 && (
          // Decorative summary of the list below, where every holding has its name and value.
          <div aria-hidden className="mt-4 flex h-3 gap-1">
            {split.map((x) => (
              <span key={x.id} className="min-w-1.5 rounded-full" style={{ flexGrow: x.share, flexBasis: 0, background: colour(x.id) }} />
            ))}
          </div>
        )}
        {pledge.pledged > 0 && (
          <>
            <dl className="tabular mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-hero-track pt-3">
              <div>
                <dt className="flex items-center gap-1 text-[0.8125rem] text-hero-muted">
                  <Lock aria-hidden size={13} strokeWidth={2.25} /> {t("home.pledged")}
                </dt>
                <dd className="text-[1.0625rem] font-semibold">{formatINR(pledge.pledged)}</dd>
              </div>
              <div>
                <dt className="text-[0.8125rem] text-hero-muted">{t("home.free")}</dt>
                <dd className="text-[1.0625rem] font-semibold">{formatINR(pledge.free)}</dd>
              </div>
              {pledge.ineligible > 0 && (
                <div>
                  <dt className="text-[0.8125rem] text-hero-muted">{t("home.cantPledge")}</dt>
                  <dd className="text-[1.0625rem] font-semibold">{formatINR(pledge.ineligible)}</dd>
                </div>
              )}
            </dl>
            <p className="mt-2 text-pretty text-[0.8125rem] text-hero-muted">{t("home.pledgedNote")}</p>
          </>
        )}
        {margin > 0 && (
          <p className="tabular mt-3 border-t border-hero-track pt-3 text-[0.875rem] text-hero-muted">{t("home.marginApart", { amount: formatINR(margin) })}</p>
        )}
      </section>

      <NextStep />

      <section aria-labelledby="holdings-h" className="mt-1">
        <h2 id="holdings-h" className="mb-2 text-[1.0625rem] font-semibold">
          {t("home.holdings")}
        </h2>
        {own.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-5 py-8 text-center">
            <p className="text-[1.0625rem] font-semibold">{t("home.empty.title")}</p>
            <p className="mx-auto mt-1 max-w-72 text-[0.9375rem] text-ink-muted">{t("home.empty.body")}</p>
          </div>
        ) : (
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
            {own.map((h) => {
              const eligible = isEligible(h);
              const units = h.units.toLocaleString("en-IN");
              const g = holdingGain(h);
              const locked = Math.min(h.units, pledgedUnits[h.id] ?? 0);
              return (
                <li key={h.id} className="flex items-center gap-3 px-4 py-3">
                  <HoldingAvatar h={h} />
                  <div className="min-w-0 flex-1">
                    {/* Two lines: long scheme names differ at the end (plan, option), so don't cut to one. */}
                    <p className="line-clamp-2 text-[0.9375rem] font-medium leading-snug" title={name(h)}>
                      {name(h)}
                    </p>
                    <p className="tabular text-[0.8125rem] text-ink-muted">
                      {t(h.units === 1 ? "home.unit" : "home.units", { units })}
                      {!eligible && h.price > 0 && ` · ${t("home.notEligibleNote")}`}
                    </p>
                    {locked > 0 && (
                      <p className="tabular mt-0.5 flex items-start gap-1 text-[0.8125rem] font-medium text-primary">
                        <Lock aria-hidden size={13} strokeWidth={2.25} className="mt-[0.2em] shrink-0" />
                        {locked >= h.units
                          ? t("home.pledgedAll")
                          : t("home.pledgedSome", { n: locked.toLocaleString("en-IN", { maximumFractionDigits: 3 }) })}
                      </p>
                    )}
                  </div>
                  <p className="tabular shrink-0 text-right text-[0.9375rem] font-medium">
                    {h.price > 0 ? (
                      <>
                        {formatINR(holdingValue(h))}
                        {h.units > 0 && (
                          <span className={`block text-[0.8125rem] ${g.amount >= 0 ? "text-safe" : "text-risk"}`}>
                            {signed(g.amount, formatPct(Math.abs(g.pct), 1))}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-[0.8125rem] font-normal text-ink-muted">{t("home.notEligible")}</span>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {futures.length > 0 && (
        <section aria-labelledby="futures-h">
          <h2 id="futures-h" className="mb-2 text-[1.0625rem] font-semibold">
            {t("home.marginTitle")}
          </h2>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
            {futures.map((h) => (
              <li key={h.id} className="flex items-center gap-3 px-4 py-3">
                <HoldingAvatar h={h} />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[0.9375rem] font-medium leading-snug">{name(h)}</p>
                  <p className="text-pretty text-[0.8125rem] text-ink-muted">{t("home.fnoNote")}</p>
                </div>
                <p className="tabular shrink-0 text-[0.9375rem] font-medium">{formatINR(holdingValue(h))}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** The one card that matters right now. */
function NextStep() {
  const t = useT();
  const cfg = useLoanConfig();
  const holdings = useApp((s) => s.holdings);
  const tutorial = useApp((s) => s.tutorial);
  const pledgedIds = useApp((s) => s.loan.pledgedIds);
  const track = useApp((s) => s.track);
  const { limit: loanLimit, callLim, drawn, available, inCall, shortfall } = useLoanNumbers();

  const hasLoan = pledgedIds.some((id) => holdings.some((h) => h.id === id));
  const offer = eligibleLimit(
    holdings,
    holdings.filter((h) => isEligible(h)).map((h) => h.id),
  );
  const showOffer = !hasLoan && offer > 0;

  useEffect(() => {
    // Log the offer once per demo session (not on every remount or edit), only if one was shown.
    const { events, session } = useApp.getState();
    if (showOffer && !events.some((e) => e.name === "offer_seen" && e.session === session)) {
      track("offer_seen", { limit: Math.round(offer) });
    }
  }, [showOffer, offer, track]);

  // Being warned here counts the same as being warned on the Loan tab. Logged once per level.
  const c = cushion(drawn, callLim);
  const tier = hasLoan && drawn > 0 ? alertTier(c, cfg, inCall) : "none";
  const loggedTier = useRef<string>("none");
  useEffect(() => {
    if (tier !== "none" && tier !== loggedTier.current) {
      track("alert_shown", { tier, cushion: Math.round(c * 1000) / 1000, screen: "home" });
    }
    loggedTier.current = tier;
  }, [tier, c, track]);

  if (showOffer) {
    return (
      <Card Icon={Sparkle} eyebrow={t("home.offer.eyebrow")} title={t("home.offer.title", { limit: formatLimit(offer) })} body={t("home.offer.body")}>
        <ButtonLink href={tutorial ? "/eligibility" : "/onboarding"} onClick={() => track("borrow_tapped", { from: "home_offer" })} className="mt-4">
          {tutorial ? t("home.offer.ctaReturning") : t("home.offer.cta")}
          <ArrowRight aria-hidden size={18} />
        </ButtonLink>
      </Card>
    );
  }
  if (!hasLoan) return null;

  if (drawn <= 0) {
    return (
      <Card Icon={HandCoins} eyebrow={t("home.ready.eyebrow")} title={t("home.ready.title", { limit: formatLimit(loanLimit) })} body={t("home.ready.body")}>
        <ButtonLink href="/loan" variant="secondary" className="mt-4">
          {t("home.loan.cta")}
        </ButtonLink>
      </Card>
    );
  }

  if (tier !== "none") {
    const red = inCall || cushionBand(c, cfg) === "red";
    const key = tier === "margin_call" ? "call" : tier;
    const vars = {
      pct: formatPct(Math.max(0, c)),
      fall: c < 0.005 ? "<1%" : formatPct(c),
      drawn: formatINR(drawn),
      repay: formatINR(Math.min(drawn, repayToSafe(drawn, callLim, cfg.band.green))),
      target: formatPct(cfg.band.green),
      limit: formatLimit(loanLimit),
      shortfall: formatShortfall(shortfall),
    };
    return (
      <Card
        Icon={red ? OctagonAlert : TriangleAlert}
        tone={red ? "risk" : "watch"}
        eyebrow={t("home.warn.eyebrow")}
        title={t(`alert.${key}.title` as Key, vars)}
        body={t(`alert.${key}.body` as Key, vars)}
      >
        <ButtonLink href={tier === "margin_call" ? "/margin-call" : "/loan"} className="mt-4">
          {t(tier === "margin_call" ? "alert.call.cta" : "home.warn.cta")}
          <ArrowRight aria-hidden size={18} />
        </ButtonLink>
      </Card>
    );
  }
  // "On track" only when the cushion itself reads safe, so the label never contradicts the bar.
  const safe = cushionBand(c, cfg) === "green";
  return (
    <Card
      Icon={safe ? ShieldCheck : TriangleAlert}
      tone={safe ? "safe" : "thin"}
      eyebrow={t(safe ? "home.loan.eyebrow" : "home.loan.thin")} title={t("home.loan.title", { amount: formatINR(drawn) })} body={available >= 1 ? t("home.loan.body", { amount: formatLimit(available) }) : t("home.loan.full")}>
      <div className="mt-4">
        <CushionBar used={drawn} limit={callLim} />
      </div>
      <ButtonLink href="/loan" variant="secondary" className="mt-4">
        {t("home.loan.cta")}
      </ButtonLink>
    </Card>
  );
}

const CARD_TONE = {
  plain: { box: "border-border bg-card", icon: "bg-primary-tint text-primary", text: "text-primary" },
  safe: { box: "border-border bg-card", icon: "bg-safe-tint text-safe", text: "text-safe" },
  thin: { box: "border-border bg-card", icon: "bg-watch-tint text-watch", text: "text-watch" },
  watch: { box: "border-watch/40 bg-watch-tint", icon: "bg-card text-watch", text: "text-watch" },
  risk: { box: "border-risk/40 bg-risk-tint", icon: "bg-card text-risk", text: "text-risk" },
};

function Card({
  Icon,
  tone = "plain",
  eyebrow,
  title,
  body,
  children,
}: {
  Icon: LucideIcon;
  tone?: keyof typeof CARD_TONE;
  eyebrow: string;
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  const c = CARD_TONE[tone];
  return (
    <section className={`rounded-2xl border p-5 shadow-[var(--shadow-card)] ${c.box}`}>
      <p className={`flex items-center gap-2.5 text-[0.875rem] font-semibold ${c.text}`}>
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${c.icon}`}>
          <Icon aria-hidden size={19} strokeWidth={2} />
        </span>
        {eyebrow}
      </p>
      <h2 className="tabular mt-3 text-balance text-[1.375rem] font-semibold leading-snug">{title}</h2>
      <p className="tabular mt-1.5 text-pretty text-[0.9375rem] text-ink-muted">{body}</p>
      {children}
    </section>
  );
}

export default function Home() {
  return (
    <Hydrated>
      <HomeContent />
    </Hydrated>
  );
}
