"use client";
import { usePathname } from "next/navigation";
import { Suspense, useEffect } from "react";
import { Toaster } from "sonner";
import { DevDataToggle } from "./DevDataToggle";
import { LanguageGate } from "./LanguageGate";
import { useApp } from "@/lib/state/store";

/** Rehydrates persisted state after mount, keeps <html lang> in sync, mounts the toaster. */
export function Providers({ children }: { children: React.ReactNode }) {
  const lang = useApp((s) => s.lang);
  const theme = useApp((s) => s.theme);
  const textSize = useApp((s) => s.textSize);
  const hydrated = useApp((s) => s.hydrated);
  // The case study page is opened from outside the app, so it never asks for a language first.
  const standalone = usePathname().startsWith("/replay");
  const askLanguage = useApp((s) => s.hydrated && !s.langChosen) && !standalone;

  useEffect(() => {
    void useApp.persist.rehydrate();
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Theme and text size go on <html>; "system" follows the phone while the app is open.
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && media.matches);
      root.dataset.theme = dark ? "dark" : "light";
      const bg = getComputedStyle(root).getPropertyValue("--bg").trim();
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", bg));
    };
    if (hydrated) {
      apply();
      root.dataset.text = textSize;
    }
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme, textSize, hydrated]);

  return (
    <>
      {askLanguage ? <LanguageGate /> : children}
      <Suspense fallback={null}>
        <DevDataToggle />
      </Suspense>
      <Toaster
        position="top-center"
        offset="calc(12px + env(safe-area-inset-top, 0px))"
        mobileOffset="calc(12px + env(safe-area-inset-top, 0px))"
        toastOptions={{
          style: {
            fontFamily: "var(--font-sans)",
            borderRadius: 14,
            border: "1px solid var(--border)",
            background: "var(--card)",
            color: "var(--ink)",
          },
        }}
      />
    </>
  );
}

/** Renders children only once local state has loaded; a calm skeleton until then (usually one frame). */
export function Hydrated({ children }: { children: React.ReactNode }) {
  const hydrated = useApp((s) => s.hydrated);
  if (!hydrated) {
    return (
      <div aria-hidden className="flex flex-col gap-3 p-5">
        <div className="h-6 w-40 rounded-md bg-surface-muted" />
        <div className="h-28 rounded-xl bg-surface-muted" />
        <div className="h-16 rounded-xl bg-surface-muted" />
        <div className="h-16 rounded-xl bg-surface-muted" />
      </div>
    );
  }
  return <>{children}</>;
}
