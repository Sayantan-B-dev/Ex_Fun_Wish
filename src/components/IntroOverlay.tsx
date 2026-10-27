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
      className={`pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-2.5 overflow-y-auto bg-[#0d0d16] px-4 py-5 text-center transition-opacity duration-500 ease-out motion-reduce:transition-none sm:gap-3 sm:px-6 sm:py-6 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <span className="h-px w-10 shrink-0 bg-[#c99b52]/70 sm:w-14" />
      <p className="text-[0.625rem] font-semibold uppercase tracking-[0.28em] text-[#c99b52] sm:text-[0.7rem] sm:tracking-[0.34em]">
        {eyebrow}
      </p>
      <p className="max-w-full break-words font-display text-2xl leading-tight text-[#f6ebdd] sm:text-3xl">{title}</p>
      <p className="max-w-md text-balance font-script text-sm leading-relaxed text-[#f6ebdd]/50 sm:text-base">
        {CONTENT.ui.intro.title}
      </p>

      <div
        className="mt-1 w-full max-w-xs shrink-0 sm:max-w-sm"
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
