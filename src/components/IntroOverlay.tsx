"use client";

import { CONTENT } from "@/content/config";

type IntroOverlayProps = {
  eyebrow: string;
  title: string;
  visible: boolean;
  /** 0–100. */
  progress: number;
  completed: number;
  total: number;
  current: string;
};

/**
 * The HTML half of the intro: plain markup and CSS shown while every room's
 * models and photos are downloaded. It is the only mandatory wait, so the bar
 * reports real bytes and the current file rather than an indeterminate spinner.
 */
export function IntroOverlay({
  eyebrow,
  title,
  visible,
  progress,
  completed,
  total,
  current,
}: IntroOverlayProps) {
  const rounded = Math.min(100, Math.max(0, Math.round(progress)));

  return (
    <div
      aria-hidden={!visible}
      className={`pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-[#0d0d16] px-6 text-center transition-opacity duration-500 ease-out motion-reduce:transition-none ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <span className="h-px w-14 bg-[#c99b52]/70" />
      <p className="text-[0.75rem] font-semibold uppercase tracking-[0.42em] text-[#c99b52]">
        {eyebrow}
      </p>
      <p className="font-display text-4xl text-[#f6ebdd] sm:text-5xl">{title}</p>
      <p className="font-script text-lg text-[#f6ebdd]/50">
        {CONTENT.ui.intro.title}
      </p>

      <div
        className="mt-2 w-full max-w-sm"
        role="progressbar"
        aria-label={CONTENT.ui.intro.ariaLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={rounded}
      >
        <div className="h-1.5 overflow-hidden rounded-full bg-[#f6ebdd]/15">
          <div
            className="h-full rounded-full bg-[#c99b52] transition-[width] duration-200 ease-out"
            style={{ width: `${rounded}%` }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between gap-4 text-[0.7rem] uppercase tracking-[0.18em] text-[#f6ebdd]/50">
          <span>{rounded}%</span>
          <span>{CONTENT.ui.intro.assets(completed, total)}</span>
        </div>

        <p className="mt-1 h-4 truncate text-xs text-[#f6ebdd]/40">
          {current ||
            (rounded >= 100
              ? CONTENT.ui.intro.starting
              : CONTENT.ui.intro.preparing)}
        </p>
      </div>
    </div>
  );
}
