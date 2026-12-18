"use client";
import { useApp } from "@/lib/state/store";
import { en, type Key } from "./en";
import { hi } from "./hi";

export type { Key };
const dicts = { en, hi };

/** Translate with `{name}` placeholders: t("ob.step", { n: 2 }). */
export function translate(lang: "en" | "hi", key: Key, vars?: Record<string, string | number>): string {
  let s: string = dicts[lang][key] ?? en[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

export function useT() {
  const lang = useApp((s) => s.lang);
  return (key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars);
}

/** "1 Jan 2027" / "1 जन॰ 2027". Dates are plain YYYY-MM-DD in UTC (see lib/engine/dates). */
export function formatDate(iso: string, lang: "en" | "hi"): string {
  return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

export function useFormatDate() {
  const lang = useApp((s) => s.lang);
  return (iso: string) => formatDate(iso, lang);
}
