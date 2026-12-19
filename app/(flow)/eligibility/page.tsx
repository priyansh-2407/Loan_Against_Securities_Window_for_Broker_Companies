"use client";
/**
 * F2 Portfolio and eligibility.
 * Per holding: value, LTV in plain words ("₹50 per ₹100"), what it can add to the limit,
 * and a reason when it can't be pledged. Total limit on top, shown honestly (RESEARCH: a
 * business owner needed more than his portfolio could support).
 */
import { Info, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/las/Button";
import { FlowBar, StickyFooter } from "@/components/las/Chrome";
import { HoldingAvatar, useHoldingName } from "@/components/las/Holding";
import { HowItWorksSheet } from "@/components/las/HowItWorks";
import { Hydrated } from "@/components/las/Providers";
import { Sheet } from "@/components/las/Sheet";
import type { DemoHolding } from "@/lib/data/portfolio";
import {
  eligibleAmount,
  eligibleLimit,
  formatINR,
  holdingValue,
  isEligible,
  ltvFor,
  formatPct,
  fallAtFullLimit,
  formatLimit,
} from "@/lib/engine";
import { useT, type Key } from "@/lib/i18n";
import { useApp } from "@/lib/state/store";

export default function EligibilityPage() {
  return (
    <>
      <FlowBar />
      <main className="flex flex-1 flex-col">
        <Hydrated>
          <Eligibility />
        </Hydrated>
      </main>
    </>
  );
}

function Eligibility() {
  const t = useT();
  const router = useRouter();
  const holdings = useApp((s) => s.holdings);
  const [howOpen, setHowOpen] = useState(false);
  const [editing, setEditing] = useState<DemoHolding | null>(null);

  const eligibleIds = holdings.filter((h) => isEligible(h)).map((h) => h.id);
  const limit = eligibleLimit(holdings, eligibleIds);

  return (
    <div className="enter flex flex-1 flex-col">
      <div className="flex flex-col gap-4 px-5 pt-2">
        <h1 className="text-[1.5rem] font-semibold leading-tight">{t("elig.title")}</h1>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
          <p className="text-[0.9375rem] text-ink-muted">{t("elig.limitLabel")}</p>
          <p className="tabular text-[2.5rem] font-semibold leading-tight tracking-tight">{formatLimit(limit)}</p>
          <p className="mt-1 text-[0.875rem] text-ink-muted">{t("elig.limitSub")}</p>
          <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-primary-tint p-3">
            <Info aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-primary" />
            <p className="text-[0.875rem] text-ink">
              {t("elig.ltvLine")}{" "}
              <button
                type="button"
                onClick={() => setHowOpen(true)}
                className="font-medium text-primary underline decoration-primary/40 underline-offset-2"
              >
                {t("elig.howItWorks")}
              </button>
            </p>
          </div>
        </section>

        {eligibleIds.length === 0 && (
          <p className="rounded-xl bg-watch-tint p-4 text-[0.9375rem] text-ink">{t("elig.none")}</p>
        )}

        <ul className="flex flex-col gap-3">
          {holdings.map((h) => (
            <HoldingCard key={h.id} h={h} onEdit={() => setEditing(h)} />
          ))}
        </ul>

        <p className="px-1 text-[0.875rem] text-ink-muted">{t("elig.honest")}</p>
      </div>

      <StickyFooter screen="eligibility">
        <Button disabled={limit <= 0} onClick={() => router.push("/pledge")}>
          {t("elig.cta")}
        </Button>
      </StickyFooter>

      <HowItWorksSheet open={howOpen} onOpenChange={setHowOpen} />
      <EditUnitsSheet holding={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function HoldingCard({ h, onEdit }: { h: DemoHolding; onEdit: () => void }) {
  const t = useT();
  const name = useHoldingName();
  const eligible = isEligible(h);
  const reason: Key | null = eligible
    ? null
    : h.kind === "fno"
      ? "elig.reason.fno"
      : h.kind === "commodity_etf"
        ? "elig.reason.commodity_etf"
        : "elig.reason.zero";

  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <HoldingAvatar h={h} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[1rem] font-medium leading-snug" title={name(h)}>
            {name(h)}
          </p>
          <p className="text-[0.8125rem] text-ink-muted">{t(`kind.${h.kind}` as Key)}</p>
        </div>
        {h.kind !== "fno" && h.kind !== "commodity_etf" && (
          <button
            type="button"
            onClick={onEdit}
            aria-label={`${t("elig.edit")}: ${name(h)}`}
            className="pressable -mr-2 -mt-1 grid size-11 shrink-0 place-items-center rounded-full text-ink-muted active:bg-surface-muted"
          >
            <Pencil aria-hidden size={18} strokeWidth={1.75} />
          </button>
        )}
      </div>

      {eligible ? (
        <div className="mt-3 rounded-xl bg-bg p-3">
          {/* Two columns so crore-sized amounts never collide; amounts are never truncated. */}
          <dl className="grid grid-cols-2 gap-3">
            <Stat label={t("elig.value")} value={formatINR(holdingValue(h))} />
            <Stat label={t("elig.canBorrow")} value={formatLimit(eligibleAmount(h))} strong />
          </dl>
          <p className="tabular mt-2 border-t border-border pt-2 text-[0.8125rem] text-ink-muted">
            <span className="font-medium text-ink">
              {t("elig.ltv")} {Math.round(ltvFor(h.kind) * 100)}%
            </span>{" "}
            · {t("elig.ltvPer100", { n: Math.round(ltvFor(h.kind) * 100) })} ·{" "}
            {t("elig.callAt", { pct: formatPct(fallAtFullLimit(h.kind)) })}
          </p>
        </div>
      ) : (
        <div className="mt-3 rounded-xl bg-surface-muted p-3">
          <p className="text-[0.875rem] font-medium text-ink-muted">{t("elig.notEligible")}</p>
          {reason && <p className="text-[0.875rem] text-ink-muted">{t(reason)}</p>}
        </div>
      )}
    </li>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.8125rem] text-ink-muted">{label}</dt>
      <dd className={`tabular text-[1.0625rem] leading-snug ${strong ? "font-semibold text-safe" : "font-medium"}`}>{value}</dd>
    </div>
  );
}

const WHOLE_UNITS = new Set(["share", "etf", "reit", "invit"]);

function EditUnitsSheet({ holding, onClose }: { holding: DemoHolding | null; onClose: () => void }) {
  const t = useT();
  const name = useHoldingName();
  const setUnits = useApp((s) => s.setUnits);
  const [draft, setDraft] = useState("");
  const [lastId, setLastId] = useState<string | null>(null);

  // Reset the draft whenever a different holding opens the sheet.
  if (holding && holding.id !== lastId) {
    setLastId(holding.id);
    setDraft(String(holding.units));
  }

  // Pledged units can't be sold while money is owed, so units can't go below them.
  const loan = useApp((s) => s.loan);
  const floor = holding && loan.drawn > 0 ? (loan.pledgedUnits[holding.id] ?? 0) : 0;
  const whole = holding ? WHOLE_UNITS.has(holding.kind) : false;
  const parsed = Number(draft.replace(/,/g, ""));
  const valid = draft.trim() !== "" && Number.isFinite(parsed) && parsed >= floor && parsed <= 1e9 && (!whole || Number.isInteger(parsed));
  const preview = holding && valid ? { ...holding, units: parsed } : null;

  return (
    <Sheet
      open={!!holding}
      onOpenChange={(o) => !o && onClose()}
      title={t("elig.editTitle")}
      description={holding ? name(holding) : undefined}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (holding && valid) {
            setUnits(holding.id, parsed);
            onClose();
          }
        }}
      >
        <label htmlFor="units" className="text-[0.875rem] font-medium">
          {t("elig.unitsLabel")}
        </label>
        <input
          id="units"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          inputMode={whole ? "numeric" : "decimal"}
          enterKeyHint="done"
          autoComplete="off"
          aria-invalid={!valid}
          className="tabular mt-1.5 h-13 w-full rounded-xl border border-border bg-bg px-4 text-[1.25rem] font-medium outline-none focus:border-primary"
        />
        <p className="mt-2 text-[0.875rem] text-ink-muted">{t("elig.editHelp")}</p>
        {floor > 0 && (
          <p className={`mt-1 text-[0.875rem] ${parsed < floor ? "text-risk" : "text-ink-muted"}`}>
            {t("elig.pledgedFloor", { units: floor.toLocaleString("en-IN", { maximumFractionDigits: 3 }) })}
          </p>
        )}
        {preview && isEligible(preview) && (
          <p className="tabular mt-3 text-[0.9375rem]">
            {t("elig.canBorrow")}: <span className="font-semibold text-safe">{formatLimit(eligibleAmount(preview))}</span>
          </p>
        )}
        <Button type="submit" disabled={!valid} className="mt-5">
          {t("elig.save")}
        </Button>
      </form>
    </Sheet>
  );
}
