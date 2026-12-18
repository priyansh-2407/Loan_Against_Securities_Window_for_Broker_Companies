"use client";
import type { DemoHolding } from "@/lib/data/portfolio";
import { useApp } from "@/lib/state/store";

const KIND_TONE: Record<string, string> = {
  equity_mf: "bg-primary-tint text-primary",
  liquid_mf: "bg-safe-tint text-safe",
  debt_mf: "bg-safe-tint text-safe",
  share: "bg-watch-tint text-watch",
  etf: "bg-primary-tint text-primary",
  reit: "bg-surface-muted text-ink-muted",
  invit: "bg-surface-muted text-ink-muted",
  fno: "bg-surface-muted text-ink-muted",
  commodity_etf: "bg-surface-muted text-ink-muted",
};

/** Two-letter avatar from the short name, toned by asset class (decorative). */
export function HoldingAvatar({ h }: { h: DemoHolding }) {
  const letters = h.short.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "··";
  return (
    <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-semibold ${KIND_TONE[h.kind]}`}>
      {letters}
    </span>
  );
}

export function useHoldingName() {
  const lang = useApp((s) => s.lang);
  return (h: DemoHolding) => (lang === "hi" && h.nameHi ? h.nameHi : h.name);
}
