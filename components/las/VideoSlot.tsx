"use client";
/**
 * Tutorial video slot (F1). Pass `src` later to play a real video; until then it
 * shows a poster frame with the duration, and tapping explains the video is coming.
 */
import { Play } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export function VideoSlot({
  src,
  label,
  duration,
  soonMessage,
}: {
  src?: string;
  label: string;
  duration: string;
  soonMessage: string;
}) {
  const [playing, setPlaying] = useState(false);

  if (src && playing) {
    return (
      <video src={src} controls autoPlay playsInline className="aspect-video w-full rounded-xl bg-ink" aria-label={label} />
    );
  }

  return (
    <button
      type="button"
      onClick={() => (src ? setPlaying(true) : toast(soonMessage))}
      className="pressable group relative flex aspect-video w-full items-end overflow-hidden rounded-xl bg-primary-tint text-left"
    >
      {/* Poster frame: a phone outline with a rising balance line, drawn in CSS/SVG (no stock imagery). */}
      <svg aria-hidden viewBox="0 0 320 180" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice">
        <rect x="118" y="22" width="84" height="150" rx="14" fill="#fff" stroke="#c7d2ee" strokeWidth="2" />
        <rect x="130" y="40" width="60" height="8" rx="4" fill="#dbe3f6" />
        <rect x="130" y="56" width="40" height="14" rx="4" fill="#1e3a8a" opacity=".85" />
        <path d="M130 120 L148 108 L162 114 L190 92" fill="none" stroke="#15803d" strokeWidth="3" strokeLinecap="round" />
        <rect x="130" y="140" width="60" height="16" rx="8" fill="#1e3a8a" />
      </svg>
      <span className="absolute left-1/2 top-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-primary text-white shadow-[var(--shadow-float)]">
        <Play aria-hidden size={22} fill="currentColor" className="translate-x-0.5" />
      </span>
      <span className="relative flex w-full items-center justify-between gap-2 bg-gradient-to-t from-white/95 to-white/0 px-3 pb-2.5 pt-6">
        <span className="text-[15px] font-medium text-ink">{label}</span>
        <span className="tabular shrink-0 rounded-md bg-ink/80 px-1.5 py-0.5 text-[13px] font-medium text-white">
          {duration}
        </span>
      </span>
    </button>
  );
}
