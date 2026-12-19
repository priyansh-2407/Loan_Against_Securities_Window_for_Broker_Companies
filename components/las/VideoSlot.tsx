"use client";
/**
 * Tutorial video slot (F1). Pass `src` later to play a real video; until then it
 * shows a play row with the duration, and tapping explains the video is coming.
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
      className="pressable flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-on-primary">
        <Play aria-hidden size={18} fill="currentColor" className="translate-x-0.5" />
      </span>
      <span className="flex-1 text-[0.9375rem] font-medium">{label}</span>
      <span className="tabular shrink-0 rounded-full bg-surface-muted px-2.5 py-1 text-[0.8125rem] font-medium text-ink-muted">{duration}</span>
    </button>
  );
}
