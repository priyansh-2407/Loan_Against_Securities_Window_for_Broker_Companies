"use client";
/**
 * F4 Withdraw: amount → review → done.
 * - Live safety cushion as the user types (research Q7: 47% would take more than they need).
 * - Quick picks never include the full limit (engine: quickPicks).
 * - When the amount leaves a thin cushion, the fix is shown in ₹ ("take ₹X or less").
 * - Redeem vs borrow in a sheet: conditional, labelled an estimate, never advice.
 * - Every number (rate, fee, interest a month, bank) before confirming.
 */
import { ChevronRight, Scale } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/las/Button";
import { FlowBar, StickyFooter } from "@/components/las/Chrome";
import { CushionBar } from "@/components/las/CushionBar";
import { PlantArt } from "@/components/las/Art";
import { FreshFlow } from "@/components/las/FreshFlow";
import { Hydrated } from "@/components/las/Providers";
import { RedeemVsBorrowSheet } from "@/components/las/RedeemVsBorrow";
import { CONFIG } from "@/config/defaults";
import { DEMO_BANK } from "@/lib/data/portfolio";
import {
  callLimit,
  canWithdraw,
  pledgeMorePotential,
  cushion,
  cushionBand,
  eligibleLimit,
  formatINR,
  formatINRShort,
  formatPct,
  monthlyInterest,
  quickPicks,
  safeWithdrawMax,
  termEnd,
  termStart,
  validateWithdraw,
  needsRiskConfirm,
  roundLimit,
  formatLimit,
  formatLimitShort,
} from "@/lib/engine";
import { useFormatDate, useT, type Key } from "@/lib/i18n";
import { Sheet } from "@/components/las/Sheet";
import { useApp, useCollateral, useCrashFall, useLoanConfig } from "@/lib/state/store";

type Phase = "amount" | "review" | "done";
const MAX_DIGITS = 10; // ₹99,99,99,999: far above the ₹1 crore cap, so the cap message shows instead.

export default function WithdrawPage() {
  return (
    <Hydrated>
      <FreshFlow>
        <Withdraw />
      </FreshFlow>
    </Hydrated>
  );
}

function Withdraw() {
  const t = useT();
  const router = useRouter();
  const holdings = useCollateral();
  const loan = useApp((s) => s.loan);
  const withdraw = useApp((s) => s.withdraw);
  const track = useApp((s) => s.track);

  // Two limits: what you can withdraw (lending LTV) and when a margin call starts (margin-call LTV).
  // The cushion is always measured against the margin-call limit.
  const limit = eligibleLimit(holdings, loan.pledgedIds);
  const callLim = callLimit(holdings, loan.pledgedIds);
  const cfg = useLoanConfig();
  // Fixed when the flow opens, so the done screen still shows the right "before" numbers.
  const [drawnBefore] = useState(loan.drawn);
  const available = Math.max(0, roundLimit(limit - drawnBefore));
  const [amount, setAmount] = useState(0);
  const [phase, setPhase] = useState<Phase>("amount");

  if (loan.pledgedIds.length === 0 || limit <= 0) {
    return <Empty title="wd.none.title" body="wd.none.body" cta="wd.none.cta" href="/eligibility" />;
  }
  if (!canWithdraw(available) && phase === "amount") {
    return <LimitUsed limit={limit} drawn={drawnBefore} callLim={callLim} available={available} />;
  }

  const back = () => (phase === "review" ? setPhase("amount") : router.back());

  return (
    <>
      <FlowBar
        onBack={phase === "done" ? () => router.push("/loan") : back}
        progress={phase === "amount" ? 0.5 : 1}
        progressLabel={t("wd.step", { n: phase === "amount" ? 1 : 2 })}
      />
      <main className="flex flex-1 flex-col">
        {phase === "amount" && (
          <AmountStep
            amount={amount}
            setAmount={setAmount}
            drawn={drawnBefore}
            callLim={callLim}
            available={available}
            onNext={() => setPhase("review")}
          />
        )}
        {phase === "review" && (
          <ReviewStep
            amount={amount}
            drawn={drawnBefore}
            callLim={callLim}
            feePaid={loan.feePaid}
            onConfirm={() => {
              const after = drawnBefore + amount;
              const c = cushion(after, callLim);
              withdraw(amount, CONFIG.processingFee);
              track("withdraw_completed", {
                amount,
                pctOfLimit: Math.round((after / limit) * 1000) / 1000,
                cushion: Math.round(c * 1000) / 1000,
                band: cushionBand(c, cfg),
                first: drawnBefore === 0,
              });
              setPhase("done");
            }}
          />
        )}
        {phase === "done" && <DoneStep amount={amount} drawn={drawnBefore + amount} callLim={callLim} />}
      </main>
    </>
  );
}

function AmountStep({
  amount,
  setAmount,
  drawn,
  callLim,
  available,
  onNext,
}: {
  amount: number;
  setAmount: (n: number) => void;
  drawn: number;
  callLim: number;
  available: number;
  onNext: () => void;
}) {
  const t = useT();
  const [compare, setCompare] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const track = useApp((s) => s.track);
  const fall = useCrashFall();
  const error = validateWithdraw(amount, available);
  const after = drawn + amount;
  const cfg = useLoanConfig();
  const band = cushionBand(cushion(after, callLim), cfg);
  const safeMax = Math.min(available, safeWithdrawMax(drawn, callLim, cfg));
  const chips = quickPicks(available, safeMax);
  const c = cushion(after, callLim);
  const risky = needsRiskConfirm(c, fall, cfg);
  const canTakeLess = canWithdraw(safeMax) && safeMax < amount;
  const choose = (choice: "safer" | "continue") => {
    track("risk_confirm", { choice, amount, safer: safeMax, cushion: Math.round(c * 1000) / 1000 });
    setConfirm(false);
    if (choice === "safer") setAmount(safeMax);
    else onNext();
  };
  const showFix = amount > 0 && error === null && band !== "green" && safeMax > 0;

  return (
    <div key="amount" className="enter flex flex-1 flex-col">
      <div className="flex flex-col gap-4 px-5 pt-2">
        <h1 className="text-[1.5rem] font-semibold leading-tight">{t("wd.title")}</h1>

        <label className="flex flex-col rounded-2xl border border-border bg-card px-4 pb-3 pt-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
          <span className="flex items-baseline justify-between gap-3 text-[0.875rem] text-ink-muted">
            <span>{t("wd.inputLabel")}</span>
            <span className="tabular">
              {t("wd.available")}: <span className="font-medium text-ink">{formatINR(available)}</span>
            </span>
          </span>
          <span className="mt-1 flex items-baseline gap-1">
            <span aria-hidden className="text-[2rem] font-semibold text-ink-muted">
              ₹
            </span>
            <input
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="done"
              placeholder="0"
              aria-invalid={error === "over_available" || error === "below_min"}
              aria-describedby="wd-error"
              value={amount ? amount.toLocaleString("en-IN") : ""}
              onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, "").slice(0, MAX_DIGITS)) || 0)}
              className="tabular w-full min-w-0 bg-transparent text-[2.25rem] focus-visible:outline-none font-semibold leading-tight tracking-tight outline-none placeholder:text-border"
            />
          </span>
        </label>
        {drawn > 0 && <p className="-mt-2 text-[0.875rem] text-ink-muted">{t("wd.already", { amount: formatINR(drawn) })}</p>}
        {(error === "over_available" || error === "below_min") && (
          <p id="wd-error" role="alert" className="-mt-2 text-[0.875rem] font-medium text-risk">
            {error === "over_available"
              ? t("wd.over", { amount: formatINR(available) })
              : t("wd.min", { amount: formatINR(CONFIG.minWithdraw) })}
          </p>
        )}

        {chips.length > 0 && (
          <div role="group" aria-label={t("wd.chips")} className="flex flex-wrap gap-2">
            {chips.map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={amount === v}
                onClick={() => setAmount(v)}
                className={`pressable tabular min-h-11 rounded-full border px-4 text-[0.9375rem] font-medium ${
                  amount === v ? "border-primary bg-primary-tint text-primary" : "border-border bg-card text-ink"
                }`}
              >
                {formatINRShort(v)}
              </button>
            ))}
          </div>
        )}

        <div className="rounded-2xl border border-border bg-card p-4">
          <CushionBar used={after} limit={callLim} />
          {showFix && (
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
              <p className="text-[0.875rem] text-ink-muted">{t("wd.safeFix", { target: formatPct(cfg.band.green), amount: formatINR(safeMax) })}</p>
              <button
                type="button"
                onClick={() => setAmount(safeMax)}
                className="pressable tabular min-h-11 shrink-0 rounded-full border border-primary px-3 text-[0.875rem] font-medium text-primary active:bg-primary-tint"
              >
                {t("wd.safeFixCta", { amount: formatLimitShort(safeMax) })}
              </button>
            </div>
          )}
        </div>

        {amount > 0 && error === null && (
          <>
            <p className="text-[0.875rem] text-ink-muted">
              {t("wd.interest", {
                amount: formatINR(monthlyInterest(amount)),
                rate: formatPct(CONFIG.annualRate, 1),
              })}
            </p>
            <button
              type="button"
              onClick={() => setCompare(true)}
              className="pressable flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-left"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-tint text-primary">
                <Scale aria-hidden size={20} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[0.9375rem] font-semibold">{t("wd.compare.title")}</span>
                <span className="text-[0.875rem] text-ink-muted">{t("wd.compare.body", { amount: formatINR(amount) })}</span>
              </span>
              <ChevronRight aria-hidden size={20} className="shrink-0 text-ink-muted" />
            </button>
          </>
        )}
      </div>
      {/* A pause, not a block: the choice stays with the borrower. 47% would take more than they need. */}
      <Sheet open={confirm} onOpenChange={setConfirm} title={t("wd.risk.title", { pct: formatPct(Math.max(0, c)) })} description={t("wd.risk.body", { pct: c < 0.005 ? "<1%" : formatPct(c) })}>
        <div className="flex flex-col gap-4">
          {fall !== null && c < fall && <p className="rounded-xl bg-watch-tint px-3 py-2.5 text-[0.9375rem] text-watch">{t("wd.crash.no")}</p>}
          <div className="flex flex-col gap-2.5">
            {canTakeLess && <Button onClick={() => choose("safer")}>{t("wd.risk.safer", { amount: formatINR(safeMax) })}</Button>}
            <Button variant={canTakeLess ? "ghost" : "secondary"} onClick={() => choose("continue")}>
              {t("wd.risk.go", { amount: formatINR(amount) })}
            </Button>
          </div>
        </div>
      </Sheet>
      <RedeemVsBorrowSheet open={compare} onOpenChange={setCompare} amount={amount} />
      <StickyFooter screen="withdraw_amount">
        <Button disabled={error !== null} onClick={() => (risky ? setConfirm(true) : onNext())}>
          {t("wd.cta")}
        </Button>
      </StickyFooter>
    </div>
  );
}

function ReviewStep({
  amount,
  drawn,
  callLim,
  feePaid,
  onConfirm,
}: {
  amount: number;
  drawn: number;
  callLim: number;
  feePaid: boolean;
  onConfirm: () => void;
}) {
  const t = useT();
  const fmt = useFormatDate();
  const clock = useApp((s) => s.clock);
  const start = useApp((s) => termStart(s.loan.ledger)) ?? clock;
  const ends = termEnd(start, clock);
  const after = drawn + amount;
  const c = cushion(after, callLim);
  const band = cushionBand(c, useLoanConfig());
  const rows: [string, string][] = [
    [t("wdr.to"), `${DEMO_BANK.name} ${DEMO_BANK.masked}`],
    [t("wdr.rate"), t("wdr.rateValue", { rate: formatPct(CONFIG.annualRate, 1) })],
    [t("wdr.fee"), feePaid ? t("wdr.feePaid") : t("wdr.feeValue", { fee: formatINR(CONFIG.processingFee) })],
    [t("wdr.after"), `${formatPct(Math.max(0, c))} · ${t(`wd.band.${band}` as Key)}`],
    [t("wdr.repay"), t("wdr.repayValue")],
    [t("wdr.term"), t("wdr.termValue", { n: CONFIG.termMonths, date: fmt(ends) })],
  ];

  return (
    <div key="review" className="enter flex flex-1 flex-col">
      <div className="flex flex-col gap-4 px-5 pt-2">
        <h1 className="text-[1.5rem] font-semibold leading-tight">{t("wdr.title")}</h1>
        <section className="rounded-2xl border border-border bg-card p-5 text-center">
          <p className="text-[0.9375rem] text-ink-muted">{t("wdr.get")}</p>
          <p className="tabular text-[2.25rem] font-semibold leading-tight tracking-tight">{formatINR(amount)}</p>
        </section>
        {/* The one thing first-time borrowers miss: the monthly payment never reduces the loan. */}
        <section className="rounded-2xl bg-hero p-4 text-hero-ink">
          <dl className="tabular grid grid-cols-2 gap-4">
            <div>
              <dt className="text-[0.875rem] text-hero-muted">{t("wdr.monthly")}</dt>
              <dd className="text-[1.25rem] font-semibold">{t("wdr.about", { amount: formatINR(monthlyInterest(after)) })}</dd>
            </div>
            <div>
              <dt className="text-[0.875rem] text-hero-muted">{t("wdr.owe")}</dt>
              <dd className="text-[1.25rem] font-semibold">{formatINR(after)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-pretty text-[0.875rem] leading-snug">{t("wdr.only")}</p>
        </section>
        <dl className="divide-y divide-border rounded-2xl border border-border bg-card">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-start justify-between gap-4 px-4 py-3">
              <dt className="shrink-0 text-[0.9375rem] text-ink-muted">{k}</dt>
              <dd className="tabular text-balance text-right text-[0.9375rem] font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <StickyFooter screen="withdraw_review">
        <Button onClick={onConfirm}>{t("wdr.cta", { amount: formatINR(amount) })}</Button>
      </StickyFooter>
    </div>
  );
}

function DoneStep({ amount, drawn, callLim }: { amount: number; drawn: number; callLim: number }) {
  const t = useT();
  const warnAt = useApp((s) => s.warnAt);
  return (
    <div key="done" className="enter flex flex-1 flex-col">
      <div className="flex flex-col items-center gap-2 px-5 pt-8 text-center">
        <PlantArt done className="w-full max-w-60" />
        <h1 className="mt-2 text-balance text-[1.5rem] font-semibold">{t("wdd.title", { amount: formatINR(amount) })}</h1>
        <p className="max-w-80 text-[0.9375rem] text-ink-muted">
          {t("wdd.body", { bank: `${DEMO_BANK.name} ${DEMO_BANK.masked}` })}
        </p>
      </div>
      <section className="mx-5 mt-6 rounded-2xl border border-border bg-card p-4">
        <CushionBar used={drawn} limit={callLim} />
        <p className="mt-3 border-t border-border pt-3 text-[0.875rem] text-ink-muted">{t("wdd.watch", { warn: formatPct(warnAt) })}</p>
      </section>
      <StickyFooter screen="withdraw_done">
        <ButtonLink href="/loan">{t("wdd.cta")}</ButtonLink>
        <ButtonLink href="/" variant="ghost">
          {t("wdd.home")}
        </ButtonLink>
      </StickyFooter>
    </div>
  );
}

/**
 * Limit used up (less than the minimum left). Explains, in ₹, why the higher margin-call
 * level isn't more money to borrow, and offers the two ways to free up room.
 */
function LimitUsed({ limit, drawn, callLim, available }: { limit: number; drawn: number; callLim: number; available: number }) {
  const t = useT();
  const router = useRouter();
  const holdings = useApp((s) => s.holdings);
  const more = pledgeMorePotential(holdings, useApp((s) => s.loan.pledgedUnits));
  return (
    <>
      <FlowBar onBack={() => router.back()} />
      <main className="enter flex flex-1 flex-col gap-4 px-5 pt-6">
        <h1 className="text-balance text-[1.375rem] font-semibold leading-tight">{t("wd.full.title")}</h1>
        <dl className="tabular divide-y divide-border rounded-2xl border border-border bg-card px-4 text-[0.9375rem]">
          {(
            [
              // Floored like "available", so the three rows always add up.
              ["wd.full.limit", roundLimit(limit)],
              ["wd.full.used", drawn],
              ["wd.full.left", available],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-3 py-3">
              <dt className="text-ink-muted">{t(k)}</dt>
              <dd className="font-semibold">{formatINR(Math.max(0, v))}</dd>
            </div>
          ))}
        </dl>
        <p className="text-[0.9375rem] leading-snug">{t("wd.full.buffer", { pct: formatPct(Math.max(0, cushion(drawn, callLim))) })}</p>
        <p className="text-[0.9375rem] leading-snug text-ink-muted">
          {more.ids.length > 0
            ? t("wd.full.how", { adds: formatLimit(more.adds) })
            : t("wd.full.howRepay")}
        </p>
        <div className="mt-2 flex flex-col gap-2.5">
          {more.ids.length > 0 && <ButtonLink href="/pledge">{t("wd.full.pledge", { adds: formatLimitShort(more.adds) })}</ButtonLink>}
          <ButtonLink href="/loan" variant={more.ids.length > 0 ? "secondary" : "primary"}>
            {t("wd.full.cta")}
          </ButtonLink>
        </div>
      </main>
    </>
  );
}

function Empty({ title, body, cta, href }: { title: Key; body: Key; cta: Key; href: string }) {
  const t = useT();
  const router = useRouter();
  return (
    <>
      <FlowBar onBack={() => router.back()} />
      <main className="enter flex flex-1 flex-col items-center gap-3 px-6 pt-20 text-center">
        <h1 className="text-[1.25rem] font-semibold">{t(title)}</h1>
        <p className="max-w-72 text-[0.9375rem] text-ink-muted">{t(body)}</p>
        <ButtonLink href={href} className="mt-3">
          {t(cta)}
        </ButtonLink>
      </main>
    </>
  );
}
