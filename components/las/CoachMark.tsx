"use client";
/**
 * Coach mark (F1/F3): on the first pass through the pledge flow, ring the next
 * button and say "Tap here next". Research: low phone confidence, guidance wanted by 80%.
 * Wraps its child; renders nothing extra when `show` is false.
 */
export function CoachMark({ show, label, children }: { show: boolean; label: string; children: React.ReactNode }) {
  if (!show) return <>{children}</>;
  return (
    // Top margin reserves room for the bubble so it never covers content above the button.
    <div className="relative mt-11">
      <div
        role="status"
        className="coach-bubble pointer-events-none absolute bottom-full left-1/2 mb-3 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-[0.875rem] font-medium text-bg shadow-[var(--shadow-float)]"
      >
        {label}
        <span aria-hidden className="absolute left-1/2 top-full -translate-x-1/2 border-x-[7px] border-t-[7px] border-x-transparent border-t-ink" />
      </div>
      <div className="coach-ring rounded-xl">{children}</div>
    </div>
  );
}
