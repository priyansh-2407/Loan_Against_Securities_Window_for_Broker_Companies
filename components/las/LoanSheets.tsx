"use client";
/**
 * Dashboard fix sheets (F5):
 * - RepaySheet: repay part or all, with a one-tap "back to safe" amount from the engine.
 * - SaleSheet: exactly what the lender would sell at a given fall, in the user's order,
 *   plus editing the order itself (sell_order_changed).
 */
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/las/Button";
import { CushionBar } from "@/components/las/CushionBar";
import { useHoldingName } from "@/components/las/Holding";
import { useLoanNumbers } from "@/components/las/LoanCards";
import { SellOrderList } from "@/components/las/SellOrderList";
import { Sheet } from "@/components/las/Sheet";
import { CONFIG } from "@/config/defaults";
import { DEMO_BANK } from "@/lib/data/portfolio";
import {
  closeOut,
  cushion,
  formatINR,
  formatINRShort,
  formatPct,
  planForcedSale,
  repayToSafe,
  stress,
  formatShortfall,
  formatShortfallShort,
} from "@/lib/engine";
import { useT } from "@/lib/i18n";
import { useApp, useCollateral, useLoanConfig } from "@/lib/state/store";

export function RepaySheet({
  open,
  onOpenChange,
  source,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the user came from, for analytics (alert fix vs action row). */
  source: string;
}) {
  const t = useT();
  const { callLim, shortfall } = useLoanNumbers();
  const cfg = useLoanConfig();
  const loan = useApp((s) => s.loan);
  const repay = useApp((s) => s.repay);
  const track = useApp((s) => s.track);
  const clock = useApp((s) => s.clock);
  // Cushion and "back to safe" are measured against the margin-call limit.
  const drawn = loan.drawn;
  const toSafe = Math.min(drawn, repayToSafe(drawn, callLim, cfg.band.green));
  // In a margin call, the smallest repayment that ends it: back within the lending limit.
  const endCall = Math.min(drawn, shortfall);
  const [amount, setAmount] = useState(0);
  const over = amount > drawn;
  const valid = amount > 0 && !over;
  // Repaying everything closes the loan: interest to date is settled and leftover credit refunded.
  const closing = valid && amount === drawn ? closeOut(loan.ledger, loan.lastDebitDate, clock, loan.credit) : null;

  const confirm = () => {
    const after = drawn - amount;
    repay(amount);
    track("fix_action", { fix: "repay", amount, source });
    toast.success(
      closing
        ? t("repay.closed")
        : t("repay.done", { amount: formatINR(amount), pct: formatPct(Math.max(0, cushion(after, callLim))) }),
    );
    setAmount(0);
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("repay.title")} description={t("repay.desc")}>
      <div className="flex flex-col gap-4">
        <label className="flex flex-col rounded-2xl border border-border bg-card px-4 py-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
          <span className="flex items-baseline justify-between gap-3 text-[0.875rem] text-ink-muted">
            <span>{t("repay.label")}</span>
            <span className="tabular">{t("repay.owe", { amount: formatINR(drawn) })}</span>
          </span>
          <span className="mt-1 flex items-baseline gap-1">
            <span aria-hidden className="text-[1.75rem] font-semibold text-ink-muted">
              ₹
            </span>
            <input
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="done"
              placeholder="0"
              aria-invalid={over}
              value={amount ? amount.toLocaleString("en-IN") : ""}
              onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, "").slice(0, 10)) || 0)}
              className="tabular w-full min-w-0 bg-transparent text-[1.875rem] font-semibold leading-tight focus-visible:outline-none placeholder:text-border"
            />
          </span>
        </label>
        {over && (
          <p role="alert" className="-mt-2 text-[0.875rem] font-medium text-risk">
            {t("repay.over", { amount: formatINR(drawn) })}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {endCall > 0 && endCall < toSafe && (
            <Chip active={amount === endCall} onClick={() => setAmount(endCall)}>
              {t("repay.endCall", { amount: formatShortfallShort(endCall) })}
            </Chip>
          )}
          {toSafe > 0 && toSafe < drawn && (
            <Chip active={amount === toSafe} onClick={() => setAmount(toSafe)}>
              {t("repay.toSafe", { target: formatPct(cfg.band.green), amount: formatShortfallShort(toSafe) })}
            </Chip>
          )}
          <Chip active={amount === drawn} onClick={() => setAmount(drawn)}>
            {t("repay.all", { amount: formatINRShort(drawn) })}
          </Chip>
        </div>
        {valid && amount < endCall && (
          <p role="status" className="rounded-xl bg-risk-tint px-3 py-2.5 text-[0.875rem] text-risk">
            {t("repay.notEnough", { amount: formatINR(endCall - amount) })}
          </p>
        )}
        {/* In a margin call, the bar would talk about a future call. Show it once the amount ends this one. */}
        {!closing && (endCall === 0 || (valid && amount >= endCall)) && (
          <div className="rounded-2xl border border-border p-4">
            <CushionBar used={valid ? drawn - amount : drawn} limit={callLim} />
          </div>
        )}
        {closing && (closing.due > 0 || closing.refund > 0) && (
          <p className="tabular text-[0.875rem]">
            {closing.due > 0 && t("repay.closeInterest", { amount: formatINR(closing.due, 2) })}{" "}
            {closing.fromCredit > 0 && t(closing.fromCredit >= closing.due ? "repay.closeAllCredit" : "repay.closeCredit", { amount: formatINR(closing.fromCredit, 2) })}{" "}
            {closing.refund > 0 && t("repay.closeRefund", { amount: formatINR(closing.refund, 2) })}
          </p>
        )}
        <p className="text-[0.875rem] text-ink-muted">{t("repay.from", { bank: `${DEMO_BANK.name} ${DEMO_BANK.masked}` })}</p>
        <Button disabled={!valid} onClick={confirm}>
          {valid ? t("repay.cta", { amount: formatINR(amount) }) : t("dash.act.repay")}
        </Button>
      </div>
    </Sheet>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`pressable tabular min-h-11 rounded-full border px-4 text-[0.9375rem] font-medium ${
        active ? "border-primary bg-primary-tint text-primary" : "border-border bg-card text-ink"
      }`}
    >
      {children}
    </button>
  );
}

export function SaleSheet({
  open,
  onOpenChange,
  fall,
  falls,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The fall to preview (fraction) for everything, or `falls` with one per holding. */
  fall: number;
  falls?: Record<string, number>;
}) {
  const t = useT();
  const name = useHoldingName();
  const holdings = useCollateral();
  const loan = useApp((s) => s.loan);
  const inCall = loan.marginCallStart !== null;
  const setSellOrder = useApp((s) => s.setSellOrder);
  const track = useApp((s) => s.track);
  const [order, setOrder] = useState(loan.sellOrder);
  const changed = order.join() !== loan.sellOrder.join();

  // Sale plan at the stressed prices, in the order shown (so edits preview instantly).
  const s = stress(holdings, loan.pledgedIds, loan.drawn, falls ? { falls } : { fall }, CONFIG, inCall);
  const plan = s.shortfall > 0 ? planForcedSale(s.holdingsAfter, order, loan.pledgedIds, loan.drawn, CONFIG, inCall) : null;
  // Same fall everywhere reads as "a 20% fall"; different falls read as "the falls you set".
  const set = falls ? Object.values(falls) : [fall];
  const mixed = set.some((f) => f !== set[0]);
  const pct = formatPct(set[0] ?? 0);

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) setOrder(useApp.getState().loan.sellOrder);
        onOpenChange(o);
      }}
      title={t("sale.title")}
      description={t("sale.desc")}
    >
      <div className="flex flex-col gap-5">
        <section>
          {plan ? (
            <>
              <p className="text-[0.9375rem] font-medium">{t(mixed ? "sale.atMixed" : "sale.at", { pct })}</p>
              <ol className="mt-2 flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
                {plan.sales.map((sale) => {
                  const h = holdings.find((x) => x.id === sale.holdingId);
                  return h ? (
                    <li key={sale.holdingId} className="flex items-start justify-between gap-3 px-4 py-3">
                      <span className="min-w-0 text-[0.9375rem]">{name(h)}</span>
                      <span className="tabular shrink-0 text-right text-[0.875rem] text-ink-muted">
                        {t("sale.units", {
                          units: sale.units.toLocaleString("en-IN", { maximumFractionDigits: 3 }),
                          amount: formatINR(sale.proceeds),
                        })}
                      </span>
                    </li>
                  ) : null;
                })}
                <li className="flex items-center justify-between gap-3 px-4 py-3 font-semibold">
                  <span className="text-[0.9375rem]">{t("sale.total")}</span>
                  <span className="tabular text-[0.9375rem]">{formatINR(plan.totalProceeds)}</span>
                </li>
              </ol>
              {plan.uncovered > 0 && (
                <p className="mt-2 rounded-xl bg-risk-tint px-3 py-2.5 text-[0.875rem] text-risk">
                  {t("sale.uncovered", { amount: formatShortfall(plan.uncovered) })}
                </p>
              )}
            </>
          ) : (
            <p className="rounded-xl bg-safe-tint px-3 py-2.5 text-[0.9375rem] text-safe">{t(mixed ? "sale.noneMixed" : "sale.none", { pct })}</p>
          )}
        </section>
        <section className="flex flex-col gap-2">
          <h3 className="text-[0.9375rem] font-semibold">{t("sale.orderTitle")}</h3>
          <SellOrderList holdings={holdings} order={order} onChange={setOrder} />
          {changed && (
            <Button
              onClick={() => {
                setSellOrder(order);
                track("sell_order_changed", { from: "dashboard" });
                toast.success(t("sale.saved"));
              }}
            >
              {t("sale.save")}
            </Button>
          )}
        </section>
      </div>
    </Sheet>
  );
}
