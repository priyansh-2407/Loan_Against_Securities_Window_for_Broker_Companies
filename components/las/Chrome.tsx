"use client";
/** App chrome: top bars, bottom nav, language toggle, help-call button, disclaimer footer. */
import { ChevronLeft, Ellipsis, HandCoins, Headset, PieChart } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { useApp } from "@/lib/state/store";

export function LangToggle() {
  const t = useT();
  const lang = useApp((s) => s.lang);
  const setLang = useApp((s) => s.setLang);
  return (
    <button
      type="button"
      onClick={() => setLang(lang === "en" ? "hi" : "en")}
      aria-label={t("lang.switchLabel")}
      className="pressable min-h-11 rounded-full border border-border bg-card px-3.5 text-[15px] font-medium text-ink active:bg-surface-muted"
    >
      {t("lang.switch")}
    </button>
  );
}

/** "Need help? Request a call" — on every step of the borrow flow (simulated). */
export function HelpCallButton({ screen }: { screen: string }) {
  const t = useT();
  const track = useApp((s) => s.track);
  return (
    <button
      type="button"
      onClick={() => {
        track("help_requested", { screen });
        toast.success(t("help.toast"), { description: t("help.toastSub") });
      }}
      className="pressable inline-flex min-h-11 items-center gap-2 self-center rounded-full px-4 text-[15px] font-medium text-primary active:bg-primary-tint"
    >
      <Headset aria-hidden size={18} strokeWidth={1.75} />
      {t("help.cta")}
    </button>
  );
}

/** Top bar for multi-step flows: back, optional progress, language. */
export function FlowBar({
  onBack,
  progress,
  progressLabel,
}: {
  onBack?: () => void;
  progress?: number;
  progressLabel?: string;
}) {
  const t = useT();
  const router = useRouter();
  return (
    <header className="sticky top-0 z-10 bg-bg/95 pt-[var(--safe-top)] backdrop-blur-sm">
      <div className="flex h-14 items-center gap-2 px-2">
        <button
          type="button"
          onClick={onBack ?? (() => router.back())}
          aria-label={t("common.back")}
          className="pressable grid size-11 place-items-center rounded-full text-ink active:bg-surface-muted"
        >
          <ChevronLeft aria-hidden size={24} strokeWidth={1.75} />
        </button>
        <div className="flex-1">
          {progress !== undefined && (
            <div
              role="progressbar"
              aria-label={progressLabel}
              aria-valuenow={Math.round(progress * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
            >
              <div
                className="h-full origin-left rounded-full bg-primary transition-transform duration-300 ease-[var(--ease-out)]"
                style={{ transform: `scaleX(${progress})` }}
              />
            </div>
          )}
        </div>
        <LangToggle />
      </div>
    </header>
  );
}

/** Primary action pinned to the bottom above the safe area, with the help-call button under it. */
export function StickyFooter({ children, screen }: { children: React.ReactNode; screen: string }) {
  return (
    // Solid background (content never shows through the action area) with a short fade above it.
    <div className="sticky bottom-0 mt-auto flex flex-col gap-2 bg-bg px-5 pb-[calc(12px+var(--safe-bottom))] pt-3 before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-bg before:to-bg/0">
      {children}
      <HelpCallButton screen={screen} />
    </div>
  );
}

export function Disclaimer() {
  const t = useT();
  return <p className="px-5 py-4 text-center text-[13px] text-ink-muted">{t("footer.prototype")}</p>;
}

const TABS = [
  { href: "/", key: "nav.portfolio", Icon: PieChart },
  { href: "/loan", key: "nav.loan", Icon: HandCoins },
  { href: "/more", key: "nav.more", Icon: Ellipsis },
] as const;

export function BottomNav() {
  const t = useT();
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 z-10 border-t border-border bg-card/95 pb-[var(--safe-bottom)] backdrop-blur-sm"
    >
      <ul className="grid grid-cols-3">
        {TABS.map(({ href, key, Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[12px] font-medium ${
                  active ? "text-primary" : "text-ink-muted"
                }`}
              >
                <Icon aria-hidden size={22} strokeWidth={active ? 2 : 1.75} />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
