"use client";
import type { DemoHolding } from "@/lib/data/portfolio";
import { useApp } from "@/lib/state/store";

/** One colour per holding, same in the list and the portfolio bar. None of them is a safety colour. */
const HOLDING_COLOURS = ["var(--h1)", "var(--h2)", "var(--h3)", "var(--h4)", "var(--h5)"];

export function useHoldingColour() {
  const holdings = useApp((s) => s.holdings);
  return (id: string) => {
    const i = Math.max(0, holdings.findIndex((h) => h.id === id));
    // Futures are a deposit, not an investment: neutral, so they never share a fund's colour.
    return holdings[i]?.kind === "fno" ? "var(--ink-muted)" : HOLDING_COLOURS[i % HOLDING_COLOURS.length];
  };
}

/** Two-letter avatar from the short name, coloured per holding (decorative). */
export function HoldingAvatar({ h }: { h: DemoHolding }) {
  const colour = useHoldingColour()(h.id);
  const letters = h.short.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "··";
  return (
    <span
      aria-hidden
      className="grid size-10 shrink-0 place-items-center rounded-xl text-[0.8125rem] font-semibold "
      style={{ color: colour, background: `color-mix(in srgb, ${colour} 15%, var(--card))` }}
    >
      {letters}
    </span>
  );
}

export function useHoldingName() {
  const lang = useApp((s) => s.lang);
  return (h: DemoHolding) => (lang === "hi" && h.nameHi ? h.nameHi : h.name);
}
