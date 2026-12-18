"use client";
import { Suspense, useEffect } from "react";
import { Toaster } from "sonner";
import { DevDataToggle } from "./DevDataToggle";
import { useApp } from "@/lib/state/store";

/** Rehydrates persisted state after mount, keeps <html lang> in sync, mounts the toaster. */
export function Providers({ children }: { children: React.ReactNode }) {
  const lang = useApp((s) => s.lang);

  useEffect(() => {
    void useApp.persist.rehydrate();
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <>
      {children}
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
