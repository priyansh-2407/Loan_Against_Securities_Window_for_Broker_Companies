"use client";
/**
 * F3 Pledge flow: select → sell order → review → OTP → success.
 * - Pledges are counted in units: part of a holding can be pledged, and extra units added later.
 * - Selective pledging with a suggested reserve (fix a future shortfall without cash).
 * - Sell order chosen up front, with the cost of each sale shown (research: 53% fear losing investments).
 * - Every number on the review screen before the OTP (trust = "not hiding any numbers").
 * - Coach marks on the first pass (low phone confidence).
 */
import { Check, CircleCheck, Lock, PiggyBank } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/las/Button";
import { CoachMark } from "@/components/las/CoachMark";
import { FlowBar, StickyFooter } from "@/components/las/Chrome";
import { HoldingAvatar, useHoldingName } from "@/components/las/Holding";
import { PlantArt } from "@/components/las/Art";
import { FreshFlow } from "@/components/las/FreshFlow";
import { Hydrated } from "@/components/las/Providers";
import { SellOrderList } from "@/components/las/SellOrderList";
import { CONFIG } from "@/config/defaults";
import {
  callLimit,
  defaultSellOrder,
  eligibleAmount,
  eligibleLimit,
  collateral,
  freeUnits,
  formatINR,
  formatPct,
  isEligible,
  pledgedValue,
  suggestReserve,
  cushion,
  safeWithdrawMax,
  roundLimit,
  formatLimit,
  formatShortfall,
  loanToValue,
} from "@/lib/engine";
import type { DemoHolding } from "@/lib/data/portfolio";
import { useT } from "@/lib/i18n";
import { useApp, useCollateral, useLoanConfig } from "@/lib/state/store";

type Phase = "select" | "order" | "review" | "otp" | "done";
const STEP_OF: Record<Phase, number> = { select: 1, order: 2, review: 3, otp: 4, done: 4 };

export default function PledgePage() {
  return (
    <Hydrated>
      <FreshFlow>
        <Pledge />
      </FreshFlow>
    </Hydrated>
  );
}

function Pledge() {
  const t = useT();
  const router = useRouter();
  const holdings = useApp((s) => s.holdings);
  const loan = useApp((s) => s.loan);
  const coachMarksDone = useApp((s) => s.coachMarksDone);
  const track = useApp((s) => s.track);
  const pledge = useApp((s) => s.pledge);

  const eligible = holdings.filter((h) => isEligible(h));
  // Only pledges for holdings that still exist (and are eligible) count.
  const existing = loan.pledgedIds.filter((id) => eligible.some((h) => h.id === id));
  // Suggested reserve is computed once, when the flow opens.
  const [reserve] = useState(() => (existing.length ? [] : suggestReserve(holdings)));
  // Adding to an existing pledge ("Pledge more"): start with everything eligible ticked, since
  // adding is why you're here. While money is owed, already-pledged holdings are locked: releasing
  // them could put the loan straight into a margin call (and a real lender handles releases separately).
  const [adding] = useState(() => existing.length > 0);
  // Units that stay pledged whatever is ticked. Fixed when the flow opens, so confirming can't count them twice.
  const [base] = useState<Record<string, number>>(() =>
    adding && loan.drawn > 0 ? Object.fromEntries(existing.map((id) => [id, loan.pledgedUnits[id] ?? 0])) : {},
  );
  const [before] = useState<Record<string, number>>(() => loan.pledgedUnits);
  // Units ticked to pledge now, on top of `base`. Starts with every free unit of what we suggest pledging.
  const [picks, setPicks] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      eligible
        .filter((h) => (adding || !reserve.includes(h.id)) && freeUnits(h, base) > 0)
        .map((h) => [h.id, freeUnits(h, base)]),
    ),
  );
  // The pledge as it would be after confirming. Rounded to 3 decimals, like fund units.
  const target = Object.fromEntries(
    eligible
      .map((h) => [h.id, Math.round(((base[h.id] ?? 0) + (picks[h.id] ?? 0)) * 1000) / 1000] as const)
      .filter(([, units]) => units > 0),
  );
  const selected = Object.keys(target);
  const backing = collateral(holdings, target);
  const [order, setOrder] = useState<string[]>(() => loan.sellOrder.filter((id) => existing.includes(id)));
  // When adding, the saved sell order is the user's: keep it, and add new holdings at the end.
  const [customised, setCustomised] = useState(() => existing.length > 0 && loan.sellOrder.length > 0);
  const [phase, setPhase] = useState<Phase>("select");

  const [wasInCall] = useState(() => loan.marginCallStart !== null);

  const started = useRef(false);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      track("pledge_started", { reserveSuggested: reserve.length });
    }
  }, [track, reserve.length]);

  const limit = eligibleLimit(backing, selected);
  const coach = !coachMarksDone;

  const toOrder = () => {
    // Keep the user's order for holdings still selected; place newly selected ones by the default rule.
    const def = defaultSellOrder(holdings, selected);
    setOrder(customised ? [...order.filter((id) => selected.includes(id)), ...def.filter((id) => !order.includes(id))] : def);
    setPhase("order");
  };

  const back = () => {
    const prev: Partial<Record<Phase, Phase>> = { order: "select", review: "order", otp: "review" };
    if (phase === "done") router.push("/loan");
    else if (prev[phase]) setPhase(prev[phase]!);
    else router.back();
  };

  return (
    <>
      <FlowBar
        onBack={back}
        progress={phase === "done" ? 1 : STEP_OF[phase] / 4}
        progressLabel={t("pledge.step", { n: STEP_OF[phase] })}
      />
      <main className="flex flex-1 flex-col">
        {phase === "select" && (
          <SelectStep
            picks={picks}
            setPicks={setPicks}
            base={base}
            before={before}
            target={target}
            reserve={reserve}
            limit={limit}
            adding={adding}
            coach={coach}
            onNext={toOrder}
          />
        )}
        {phase === "order" && (
          <div key="order" className="enter flex flex-1 flex-col">
            <div className="flex flex-col gap-3 px-5 pt-2">
              <StepLabel n={2} />
              <h1 className="text-balance text-[1.375rem] font-semibold leading-tight">{t("pledge.order.title")}</h1>
              <p className="text-[0.9375rem] text-ink-muted">{t("pledge.order.body")}</p>
              {order.length > 1 && <p className="text-[0.875rem] text-ink-muted">{t("pledge.order.hint")}</p>}
              <SellOrderList
                holdings={holdings}
                order={order}
                onChange={(o) => {
                  setOrder(o);
                  setCustomised(true);
                }}
              />
              <div className="flex items-center justify-between gap-3">
                <p className="text-[0.8125rem] text-ink-muted">{t("pledge.order.later")}</p>
                {customised && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrder(defaultSellOrder(holdings, selected));
                      setCustomised(false);
                    }}
                    className="pressable min-h-11 shrink-0 rounded-full px-3 text-[0.875rem] font-medium text-primary active:bg-primary-tint"
                  >
                    {t("pledge.order.reset")}
                  </button>
                )}
              </div>
            </div>
            <StickyFooter screen="pledge_order">
              <CoachMark show={coach} label={t("coach.tapNext")}>
                <Button
                  onClick={() => {
                    track("sell_order_set", { customised });
                    setPhase("review");
                  }}
                >
                  {t("pledge.order.cta")}
                </Button>
              </CoachMark>
            </StickyFooter>
          </div>
        )}
        {phase === "review" && (
          <ReviewStep holdings={backing} adding={adding} selected={selected} order={order} limit={limit} coach={coach} onNext={() => setPhase("otp")} />
        )}
        {phase === "otp" && (
          <OtpStep
            coach={coach}
            onConfirm={() => {
              pledge(target, order, limit);
              track("otp_confirmed", { limit: Math.round(limit), pledged: selected.length });
              setPhase("done");
            }}
          />
        )}
        {phase === "done" && <DoneStep selected={selected} limit={limit} wasInCall={wasInCall} />}
      </main>
    </>
  );
}

function StepLabel({ n }: { n: number }) {
  const t = useT();
  return <p className="text-[0.875rem] font-medium text-primary">{t("pledge.step", { n })}</p>;
}

const WHOLE_UNITS = new Set<DemoHolding["kind"]>(["share", "etf", "reit", "invit"]);
const showUnits = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 3 });

function SelectStep({
  picks,
  setPicks,
  base,
  before,
  target,
  reserve,
  limit,
  adding,
  coach,
  onNext,
}: {
  /** Units ticked to pledge now, by holding id. */
  picks: Record<string, number>;
  setPicks: (p: Record<string, number>) => void;
  /** Units already pledged that can't be released while money is owed. */
  base: Record<string, number>;
  /** The pledge before this flow, and as it would be after. */
  before: Record<string, number>;
  target: Record<string, number>;
  reserve: string[];
  limit: number;
  /** "Pledge more": something is already pledged. */
  adding: boolean;
  coach: boolean;
  onNext: () => void;
}) {
  const t = useT();
  const name = useHoldingName();
  const holdings = useApp((s) => s.holdings);
  const eligible = holdings.filter((h) => isEligible(h));
  const reserveLeft = reserve.filter((id) => !(id in picks));
  const reserveHoldings = holdings.filter((h) => reserveLeft.includes(h.id));
  const reserveAdds = eligibleLimit(holdings, reserveLeft);
  const [editing, setEditing] = useState<string | null>(null);

  const addsToLimit = limit - eligibleLimit(collateral(holdings, before), Object.keys(before));
  const allPledged = adding && eligible.every((h) => freeUnits(h, before) === 0);
  const validPick = (h: DemoHolding) => {
    const n = picks[h.id];
    return n === undefined || (n > 0 && n <= freeUnits(h, base) && (!WHOLE_UNITS.has(h.kind) || Number.isInteger(n)));
  };
  const addsSomething = Object.entries(target).some(([id, units]) => units > (before[id] ?? 0));
  // Adding needs at least one extra unit; otherwise confirming would change nothing.
  const canContinue = Object.keys(target).length > 0 && eligible.every(validPick) && (!adding || addsSomething);
  const toggle = (h: DemoHolding) => {
    const next = { ...picks };
    if (h.id in next) delete next[h.id];
    else next[h.id] = freeUnits(h, base);
    if (editing === h.id) setEditing(null);
    setPicks(next);
  };

  return (
    <div key="select" className="enter flex flex-1 flex-col">
      <div className="flex flex-col gap-3 px-5 pt-2">
        <StepLabel n={1} />
        <h1 className="text-[1.5rem] font-semibold leading-tight">{t(adding ? "pledge.more.title" : "pledge.select.title")}</h1>
        <p className="flex items-start gap-2 text-[0.9375rem] text-ink-muted">
          <Lock aria-hidden size={16} className="mt-1 shrink-0" />
          {t(adding ? "pledge.more.body" : "pledge.select.body")}
        </p>

        <ul className="mt-1 flex flex-col gap-2.5">
          {eligible.map((h) => {
            const on = h.id in picks;
            const pledged = base[h.id] ?? 0;
            const free = freeUnits(h, base);
            const isLocked = free === 0;
            const pick = picks[h.id] ?? free;
            // What this row's tick is worth: the units picked, or everything free if it isn't ticked.
            const adds = eligibleAmount({ ...h, units: isLocked ? pledged : pick });
            return (
              <li
                key={h.id}
                className={`rounded-2xl border ${
                  isLocked ? "border-border bg-surface-muted" : on ? "border-primary bg-primary-tint/50" : "border-border bg-card"
                }`}
              >
                <label className={`flex min-h-16 items-center gap-3 p-3 ${isLocked ? "" : "pressable cursor-pointer"}`}>
                  <input
                    type="checkbox"
                    checked={on || isLocked}
                    disabled={isLocked}
                    onChange={() => toggle(h)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className={`grid size-6 shrink-0 place-items-center rounded-md border-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${
                      isLocked
                        ? "border-ink-muted/40 bg-ink-muted text-card"
                        : on
                          ? "border-primary bg-primary text-on-primary"
                          : "border-ink-muted/50 bg-card"
                    }`}
                  >
                    {isLocked ? <Lock size={13} strokeWidth={2.5} /> : on && <Check size={16} strokeWidth={3} />}
                  </span>
                  <HoldingAvatar h={h} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[0.9375rem] font-medium leading-snug [overflow-wrap:anywhere]">{name(h)}</span>
                    {isLocked && (
                      <span className="mt-0.5 block text-[0.8125rem] text-ink-muted">{t("pledge.more.locked")}</span>
                    )}
                    {!isLocked && pledged > 0 && (
                      <span className="tabular mt-0.5 block text-[0.8125rem] text-ink-muted">
                        {t("pledge.units.free", { pledged: showUnits(pledged), free: showUnits(free) })}
                      </span>
                    )}
                    {reserve.includes(h.id) && !on && (
                      <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-safe-tint px-2 py-0.5 text-[0.75rem] font-medium text-safe">
                        <PiggyBank aria-hidden size={13} /> {t("pledge.reserve.tag")}
                      </span>
                    )}
                  </span>
                  <span className={`tabular shrink-0 text-[0.9375rem] font-medium ${on && !isLocked ? "text-ink" : "text-ink-muted"}`}>
                    {/* Locked rows already count toward the limit: show the amount without a "+". */}
                    {isLocked ? formatINR(adds) : t("pledge.select.adds", { amount: formatINR(adds) })}
                  </span>
                </label>
                {on && !isLocked && (
                  <UnitsRow
                    h={h}
                    max={free}
                    units={pick}
                    valid={validPick(h)}
                    open={editing === h.id}
                    onOpen={() => setEditing(h.id)}
                    onChange={(n) => setPicks({ ...picks, [h.id]: n })}
                  />
                )}
              </li>
            );
          })}
        </ul>

        {reserveHoldings.length > 0 && (
          <section className="flex gap-3 rounded-2xl bg-safe-tint p-4">
            <PiggyBank aria-hidden size={22} strokeWidth={1.75} className="mt-0.5 shrink-0 text-safe" />
            <div>
              <p className="text-[0.9375rem] font-semibold">{t("pledge.reserve.title")}</p>
              <p className="text-[0.875rem] text-ink">
                {t("pledge.reserve.body", { names: reserveHoldings.map((h) => name(h)).join(", ") })}{" "}
                <span className="tabular">{t("pledge.reserve.amount", { amount: formatINR(reserveAdds) })}</span>
              </p>
            </div>
          </section>
        )}
      </div>

      <StickyFooter screen="pledge_select">
        <div className="flex items-baseline justify-between px-1">
          <span className="text-[0.9375rem] text-ink-muted">{t("pledge.select.limit")}</span>
          <span className="tabular text-[1.375rem] font-semibold">{formatLimit(limit)}</span>
        </div>
        {adding && addsToLimit > 0 && (
          <p className="tabular -mt-1 px-1 text-right text-[0.875rem] font-medium text-safe">
            {t("pledge.more.adds", { amount: formatINR(addsToLimit) })}
          </p>
        )}
        {!adding && Object.keys(picks).length === 0 && <p className="px-1 text-[0.875rem] text-risk">{t("pledge.select.none")}</p>}
        {adding && !addsSomething && (
          <p className="px-1 text-[0.875rem] text-ink-muted">{t(allPledged ? "pledge.more.allDone" : "pledge.more.noneNew")}</p>
        )}
        <CoachMark show={coach && canContinue} label={t("coach.tapNext")}>
          <Button disabled={!canContinue} onClick={onNext}>
            {t("pledge.select.cta")}
          </Button>
        </CoachMark>
      </StickyFooter>
    </div>
  );
}

/** "All 50 units · Change units": pledge only part of a holding. Opens a box to type the number. */
function UnitsRow({
  h,
  max,
  units,
  valid,
  open,
  onOpen,
  onChange,
}: {
  h: DemoHolding;
  max: number;
  units: number;
  valid: boolean;
  open: boolean;
  onOpen: () => void;
  onChange: (n: number) => void;
}) {
  const t = useT();
  const name = useHoldingName();
  const whole = WHOLE_UNITS.has(h.kind);
  const [draft, setDraft] = useState(String(units));
  const id = `units-${h.id}`;

  if (!open) {
    return (
      <div className="flex items-center justify-between gap-3 border-t border-primary/15 pl-3 pr-1">
        <span className={`tabular text-[0.875rem] ${valid ? "text-ink-muted" : "text-risk"}`}>
          {units === max ? t("pledge.units.all", { n: showUnits(max) }) : t("pledge.units.some", { n: showUnits(units), max: showUnits(max) })}
        </span>
        <button
          type="button"
          onClick={() => {
            setDraft(String(units));
            onOpen();
          }}
          className="pressable min-h-11 rounded-full px-3 text-[0.875rem] font-medium text-primary active:bg-primary-tint"
        >
          {t("pledge.units.change")}
        </button>
      </div>
    );
  }
  return (
    <div className="border-t border-primary/15 p-3">
      <label htmlFor={id} className="sr-only">
        {t("pledge.units.label", { name: name(h), max: showUnits(max) })}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          autoFocus
          value={draft}
          inputMode={whole ? "numeric" : "decimal"}
          enterKeyHint="done"
          autoComplete="off"
          aria-invalid={!valid}
          aria-describedby={valid ? undefined : `${id}-err`}
          onChange={(e) => {
            const text = e.target.value.replace(/[^\d.]/g, "");
            setDraft(text);
            onChange(Number(text) || 0);
          }}
          className="tabular h-11 w-full min-w-0 rounded-xl border border-border bg-card px-3 text-[1.0625rem] font-medium outline-none focus:border-primary"
        />
        <button
          type="button"
          onClick={() => {
            setDraft(String(max));
            onChange(max);
          }}
          className="pressable tabular min-h-11 shrink-0 rounded-full border border-border bg-card px-3.5 text-[0.875rem] font-medium text-primary"
        >
          {t("pledge.units.max", { max: showUnits(max) })}
        </button>
      </div>
      {!valid && (
        <p id={`${id}-err`} role="alert" className="mt-1.5 text-[0.8125rem] text-risk">
          {t(whole ? "pledge.units.badWhole" : "pledge.units.bad", { max: showUnits(max) })}
        </p>
      )}
    </div>
  );
}

function ReviewStep({
  holdings,
  adding,
  selected,
  order,
  limit,
  coach,
  onNext,
}: {
  /** Holdings with only the units being pledged. */
  holdings: DemoHolding[];
  adding: boolean;
  selected: string[];
  order: string[];
  limit: number;
  coach: boolean;
  onNext: () => void;
}) {
  const t = useT();
  const name = useHoldingName();
  const feePaid = useApp((s) => s.loan.feePaid);
  const value = pledgedValue(holdings, selected);
  // As a share of what's pledged: the mix's own margin-call LTV (60% for funds, 62.5% for shares).
  const ltvText = (amount: number) => `${Number((loanToValue(amount, value) * 100).toFixed(1))}%`;
  const rows: [string, string][] = [
    [
      t("pledge.review.pledging"),
      selected.length === 1
        ? t("pledge.review.holding", { value: formatINR(value) })
        : t("pledge.review.holdings", { n: selected.length, value: formatINR(value) }),
    ],
    [t("pledge.review.today"), formatINR(0)],
    [t("pledge.review.rate"), t("pledge.review.rateValue", { rate: formatPct(CONFIG.annualRate, 1) })],
    [t("wdr.term"), t("pledge.review.termValue", { n: CONFIG.termMonths })],
    // Charged once with the first withdrawal, so it's not shown again when adding to a pledge.
    ...(adding && feePaid ? [] : [[t("pledge.review.fee"), t("pledge.review.feeValue", { fee: formatINR(CONFIG.processingFee) })] as [string, string]]),
    [t("pledge.review.call"), t("pledge.review.callValue", { call: ltvText(callLimit(holdings, selected)), start: ltvText(limit) })],
    [t("pledge.review.cure"), t("pledge.review.cureValue")],
    [t("pledge.review.lender"), t("pledge.review.lenderValue")],
  ];

  return (
    <div key="review" className="enter flex flex-1 flex-col">
      <div className="flex flex-col gap-4 px-5 pt-2">
        <StepLabel n={3} />
        <h1 className="text-[1.5rem] font-semibold leading-tight">{t("pledge.review.title")}</h1>
        <section className="rounded-2xl border border-border bg-card p-5 text-center">
          <p className="text-[0.9375rem] text-ink-muted">{t("pledge.review.limit")}</p>
          <p className="tabular text-[2.25rem] font-semibold leading-tight tracking-tight">{formatLimit(limit)}</p>
        </section>
        <dl className="divide-y divide-border rounded-2xl border border-border bg-card">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-start justify-between gap-4 px-4 py-3">
              <dt className="shrink-0 text-[0.9375rem] text-ink-muted">{k}</dt>
              <dd className="tabular text-right text-[0.9375rem] font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <section>
          <h2 className="mb-2 text-[0.9375rem] font-semibold">{t("pledge.review.order")}</h2>
          <ol className="flex flex-col gap-1.5">
            {order.map((id, i) => {
              const h = holdings.find((x) => x.id === id);
              return h ? (
                <li key={id} className="flex items-center gap-2.5 text-[0.9375rem]">
                  <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-primary-tint text-[0.8125rem] font-semibold text-primary">
                    {i + 1}
                  </span>
                  <span className="min-w-0 truncate">{name(h)}</span>
                </li>
              ) : null;
            })}
          </ol>
        </section>
      </div>
      <StickyFooter screen="pledge_review">
        <CoachMark show={coach} label={t("coach.tapNext")}>
          <Button onClick={onNext}>{t("pledge.review.cta")}</Button>
        </CoachMark>
      </StickyFooter>
    </div>
  );
}

/** Seconds before an OTP can be sent again. */
const OTP_WAIT = 30;

function OtpStep({ coach, onConfirm }: { coach: boolean; onConfirm: () => void }) {
  const t = useT();
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const demo = CONFIG.demoOtp;
  // "Resend" opens after 30 seconds, as real OTP screens do.
  const [wait, setWait] = useState(OTP_WAIT);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const submit = () => {
    if (code === demo) onConfirm();
    else setWrong(true);
  };

  return (
    <div key="otp" className="enter flex flex-1 flex-col">
      <form
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex flex-col gap-3 px-5 pt-2">
          <StepLabel n={4} />
          <h1 className="text-[1.5rem] font-semibold leading-tight">{t("pledge.otp.title")}</h1>
          <p className="text-[0.9375rem] text-ink-muted">{t("pledge.otp.body")}</p>

          {/* Six boxes drawn over one real input, so paste, autofill and the numeric keypad all just work. */}
          <label htmlFor="otp" className="sr-only">
            {t("pledge.otp.label")}
          </label>
          <div className="relative mt-2" onClick={() => inputRef.current?.focus()}>
            <input
              ref={inputRef}
              id="otp"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                setWrong(false);
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              enterKeyHint="done"
              maxLength={6}
              autoFocus
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              aria-invalid={wrong}
              aria-describedby={wrong ? "otp-err" : undefined}
              className="absolute inset-0 z-10 h-full w-full opacity-0"
            />
            <div aria-hidden className="grid grid-cols-6 gap-2">
              {Array.from({ length: 6 }, (_, i) => {
                const active = focused && i === Math.min(code.length, 5);
                return (
                  <div
                    key={i}
                    className={`tabular grid h-14 place-items-center rounded-xl border-2 bg-card text-[1.375rem] font-semibold ${
                      wrong
                        ? "border-risk"
                        : active
                          ? "border-primary"
                          : code[i]
                            ? "border-ink/30"
                            : "border-border"
                    }`}
                  >
                    {code[i] ?? ""}
                  </div>
                );
              })}
            </div>
          </div>
          {wrong && (
            <p id="otp-err" role="alert" className="text-[0.875rem] text-risk">
              {t("pledge.otp.wrong")}
            </p>
          )}

          <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-bg p-3">
            <span className="tabular text-[0.9375rem]">{t("pledge.otp.demo", { otp: demo })}</span>
            <button
              type="button"
              onClick={() => {
                setCode(demo);
                setWrong(false);
              }}
              className="pressable min-h-11 rounded-full px-3 text-[0.9375rem] font-medium text-primary active:bg-primary-tint"
            >
              {t("pledge.otp.fill")}
            </button>
          </div>
          <button
            type="button"
            disabled={wait > 0}
            onClick={() => {
              setCode("");
              setWrong(false);
              setWait(OTP_WAIT);
              toast.success(t("pledge.otp.resent", { otp: demo }));
              inputRef.current?.focus();
            }}
            className="pressable tabular min-h-11 self-start rounded-full px-1 text-[0.9375rem] font-medium text-primary disabled:text-ink-muted"
          >
            {wait > 0 ? t("pledge.otp.wait", { s: wait }) : t("pledge.otp.resend")}
          </button>
        </div>
        <StickyFooter screen="pledge_otp">
          <CoachMark show={coach && code.length === 6} label={t("coach.tapNext")}>
            <Button type="submit" disabled={code.length !== 6}>
              {t("pledge.otp.cta")}
            </Button>
          </CoachMark>
        </StickyFooter>
      </form>
    </div>
  );
}

function DoneStep({ selected, limit, wasInCall }: { selected: string[]; limit: number; wasInCall: boolean }) {
  const t = useT();
  const name = useHoldingName();
  const router = useRouter();
  const holdings = useApp((s) => s.holdings);
  const track = useApp((s) => s.track);
  const drawn = useApp((s) => s.loan.drawn);
  const inCall = useApp((s) => s.loan.marginCallStart !== null);
  const owes = drawn > 0;
  const cfg = useLoanConfig();
  const callLim = callLimit(useCollateral(), selected);
  // Lead with what they can borrow and stay green, not the full limit: 47% of interviewees would take more than they need.
  const safe = Math.min(roundLimit(limit), safeWithdrawMax(0, callLim, cfg));
  const vars = {
    drawn: formatINR(drawn),
    left: formatLimit(Math.max(0, limit - drawn)),
    short: formatShortfall(Math.max(0, drawn - limit)),
  };

  return (
    <div key="done" className="enter flex flex-1 flex-col">
      <div className="flex flex-col items-center gap-2 px-5 pt-8 text-center">
        <PlantArt done className="w-full max-w-60" />
        <h1 className="mt-2 text-[1.5rem] font-semibold">{t(owes ? "pledge.more.done" : "pledge.done.title")}</h1>
        <p className="text-[0.9375rem] text-ink-muted">{t(owes ? "pledge.more.doneLimit" : "pledge.done.safe")}</p>
        <p className="tabular text-[2.5rem] font-semibold leading-tight tracking-tight">{formatLimit(owes ? limit : safe)}</p>
        <p className="max-w-80 text-[0.9375rem] text-ink-muted">{owes ? t(inCall ? "pledge.more.doneShort" : wasInCall ? "pledge.more.doneCured" : "pledge.more.doneOwe", vars) : t("pledge.done.safeBody", { pct: formatPct(cfg.band.green) })}</p>
        {!owes && (
          <p className="tabular max-w-80 text-[0.875rem] text-ink-muted">{t("pledge.done.full", { limit: formatLimit(limit), pct: formatPct(Math.max(0, cushion(limit, callLim))) })}</p>
        )}
      </div>
      <section className="mx-5 mt-6 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-[0.875rem] font-medium text-ink-muted">{t("pledge.done.pledged")}</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {holdings
            .filter((h) => selected.includes(h.id))
            .map((h) => (
              <li key={h.id} className="flex items-center gap-2.5 text-[0.9375rem]">
                <CircleCheck aria-hidden size={18} className="shrink-0 text-safe" />
                <span className="min-w-0 truncate">{name(h)}</span>
              </li>
            ))}
        </ul>
      </section>
      <StickyFooter screen="pledge_done">
        {/* Someone adding to a pledge is usually making a loan safer: don't push another withdrawal. */}
        {owes ? (
          <Button onClick={() => router.push(inCall ? "/margin-call" : "/loan")}>{t(inCall ? "alert.call.cta" : "mc.none.cta")}</Button>
        ) : (
          <>
            <Button
              onClick={() => {
                track("withdraw_started", { from: "pledge_done" });
                router.push("/withdraw");
              }}
            >
              {t("pledge.done.cta")}
            </Button>
            <Button variant="ghost" onClick={() => router.push("/loan")}>
              {t("pledge.done.later")}
            </Button>
          </>
        )}
      </StickyFooter>
    </div>
  );
}
