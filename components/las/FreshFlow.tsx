"use client";
/**
 * Starts a multi-step flow from step one every time it's opened.
 *
 * Why it's needed: Next.js can keep (with cacheComponents, it does keep) a page alive in the background after you
 * leave it, including its step and typed amounts. Without this, tapping Withdraw a second time
 * would show the previous "money is on its way" screen instead of a new form.
 *
 * How: leaving the page runs the effect's cleanup, and a new key remounts the flow while it's hidden.
 * The microtask check skips React's development-only double run, where the effect restarts at once.
 */
import { Fragment, useEffect, useRef, useState } from "react";

export function FreshFlow({ children }: { children: React.ReactNode }) {
  const [visit, setVisit] = useState(0);
  const open = useRef(false);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
      queueMicrotask(() => {
        if (!open.current) setVisit((v) => v + 1);
      });
    };
  }, []);
  return <Fragment key={visit}>{children}</Fragment>;
}
