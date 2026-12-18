"use client";
/**
 * break-ui toggle (development only). `?data=worst|one|empty|demo` swaps the portfolio
 * in the store, so every screen renders the fixture through its normal data path.
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { holdingsFor, type DataMode } from "@/lib/data/worstCase";
import { useApp } from "@/lib/state/store";

const MODES: DataMode[] = ["demo", "worst", "one", "empty"];

function Toggle() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const hydrated = useApp((s) => s.hydrated);
  const raw = params.get("data");
  const mode: DataMode | null = MODES.includes(raw as DataMode) ? (raw as DataMode) : null;

  useEffect(() => {
    if (hydrated && mode) useApp.setState({ holdings: holdingsFor(mode), basePrices: null, marketMove: 0 });
  }, [hydrated, mode]);

  return (
    <div
      style={{ font: "12px system-ui", top: "calc(60px + env(safe-area-inset-top, 0px))" }}
      className="fixed left-1/2 z-50 flex -translate-x-1/2 gap-0.5 rounded-full bg-neutral-200 p-0.5 shadow"
    >
      {MODES.map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => router.replace(`${path}?data=${m}`)}
          className={`rounded-full px-2.5 py-1 ${(mode ?? "demo") === m ? "bg-white text-black" : "text-neutral-600"}`}
        >
          {m}
        </button>
      ))}
    </div>
  );
}

export function DevDataToggle() {
  const params = useSearchParams();
  if (process.env.NODE_ENV !== "development" || !params.has("data")) return null;
  return <Toggle />;
}
