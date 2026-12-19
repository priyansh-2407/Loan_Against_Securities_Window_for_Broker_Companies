"use client";
/** A short either/or choice (2–3 options) shown in full, so nobody has to open a menu. Native radios. */
import { useId } from "react";

export function Segmented<T extends string | number>({
  label,
  hideLabel,
  value,
  options,
  onChange,
}: {
  label: string;
  hideLabel?: boolean;
  value: T;
  options: { value: T; label: string; lang?: string }[];
  onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={hideLabel ? "sr-only" : "mb-2 text-[0.9375rem] font-medium"}>{label}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-surface-muted p-1">
        {options.map((o) => (
          <label
            key={o.value}
            lang={o.lang}
            className={`pressable grid min-h-11 cursor-pointer place-items-center rounded-xl px-1 text-center text-[0.9375rem] leading-tight has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${
              o.value === value ? "bg-card font-semibold text-primary shadow-[var(--shadow-card)]" : "font-medium text-ink-muted"
            }`}
          >
            <input type="radio" name={id} checked={o.value === value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
