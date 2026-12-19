"use client";
/**
 * F7 pieces shared by the dashboard and the payouts screen.
 * Copy rule (CLAUDE.md): payouts can HELP cover interest; never "the loan pays itself".
 */
import { ChevronRight, Coins } from "lucide-react";
import Link from "next/link";
import { creditCoverMonths, creditTotal, formatINR, formatPct, monthlyInterest, nextPayoutDate, payoutHoldings, quarterlyPayout } from "@/lib/engine";
import { useFormatDate, useT, type Key } from "@/lib/i18n";
import { useApp, useCollateral } from "@/lib/state/store";

/** "₹1,800 credit covers your next 1.5 months of interest", in words that suit the amount. */
export function useCreditLine(): string {
  const t = useT();
  const loan = useApp((s) => s.loan);
  const credit = creditTotal(loan.credit);
  const amount = formatINR(credit);
  if (credit <= 0) return t("pay.credit.none");
  if (loan.drawn <= 0) return t("pay.credit.idle", { amount });
  const monthly = monthlyInterest(loan.drawn);
  const months = creditCoverMonths(credit, monthly);
  if (months < 1) return t("pay.credit.part", { amount, pct: formatPct(credit / monthly) });
  return months === 1 ? t("pay.credit.one", { amount }) : t("pay.credit.months", { amount, n: months });
}

/** Dashboard entry. Hidden unless a pledged holding pays out, or credit is still left. */
export function PayoutCard() {
  const t = useT();
  const fmt = useFormatDate();
  const holdings = useCollateral();
  const loan = useApp((s) => s.loan);
  const clock = useApp((s) => s.clock);
  const line = useCreditLine();
  const hasPayer = payoutHoldings(holdings, loan.pledgedIds).length > 0;
  const credit = creditTotal(loan.credit);
  if (!hasPayer && credit <= 0) return null;
  const off = loan.payoutMode === "off";
  return (
    <Link href="/payouts" className="pressable flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-tint text-primary">
        <Coins aria-hidden size={20} strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] font-semibold">{t(off ? "pay.card.offTitle" : (`pay.mode.${loan.payoutMode}` as Key))}</span>
        <span className="tabular block text-pretty text-[0.875rem] text-ink-muted">
          {credit > 0
            ? line
            : loan.drawn <= 0
              ? t("pay.noLoan")
              : t("pay.card.next", {
                amount: formatINR(quarterlyPayout(holdings, loan.pledgedIds)),
                date: fmt(nextPayoutDate(clock)),
              })}
        </span>
      </span>
      <ChevronRight aria-hidden size={20} className="shrink-0 text-ink-muted" />
    </Link>
  );
}
