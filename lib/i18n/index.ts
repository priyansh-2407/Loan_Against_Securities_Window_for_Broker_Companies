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
