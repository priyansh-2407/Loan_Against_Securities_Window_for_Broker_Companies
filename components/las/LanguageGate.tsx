"use client";
/**
 * First launch: pick a language before anything else. Both languages are shown, because a
 * Hindi reader shouldn't have to find Settings through English menus (research: low phone
 * confidence). After this, language lives in Settings only.
 */
import { PlantArt } from "./Art";
import { useApp, type Lang } from "@/lib/state/store";

const CHOICES: { lang: Lang; name: string; hint: string }[] = [
  { lang: "en", name: "English", hint: "Continue in English" },
  { lang: "hi", name: "हिंदी", hint: "हिंदी में आगे बढ़ें" },
];

export function LanguageGate() {
  const setLang = useApp((s) => s.setLang);
  return (
    <main className="enter flex flex-1 flex-col justify-center gap-6 px-5 pb-[calc(24px+var(--safe-bottom))] pt-[calc(24px+var(--safe-top))]">
      <PlantArt className="mx-auto w-full max-w-72" />
      <div className="text-center">
        <h1 className="text-[1.625rem] font-semibold leading-tight">Choose your language</h1>
        <p lang="hi" className="mt-1 text-[1.25rem] font-semibold">
          अपनी भाषा चुनें
        </p>
      </div>
      <div className="flex flex-col gap-3">
        {CHOICES.map((c) => (
          <button
            key={c.lang}
            type="button"
            lang={c.lang}
            onClick={() => setLang(c.lang)}
            className="pressable min-h-20 rounded-2xl border border-border bg-card px-5 text-left active:bg-primary-tint"
          >
            <span className="block text-[1.25rem] font-semibold text-primary">{c.name}</span>
            <span className="block text-[0.9375rem] text-ink-muted">{c.hint}</span>
          </button>
        ))}
      </div>
      <p className="text-center text-[0.875rem] text-ink-muted">
        You can change this in Settings.
        <span lang="hi" className="block">इसे सेटिंग्स में बदल सकते हैं।</span>
      </p>
    </main>
  );
}
