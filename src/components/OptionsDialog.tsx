"use client";

import { useEffect, useRef } from "react";
import type { RoomContent } from "@/content/rooms";

type OptionsDialogProps = {
  room: RoomContent;
  open: boolean;
  sensitivity: number;
  moveSpeed: number;
  coarsePointer: boolean;
  onSensitivityChange: (value: number) => void;
  onMoveSpeedChange: (value: number) => void;
  onRecentre: () => void;
  onReset: () => void;
  onExplore: () => void;
  onClose: () => void;
};

export function OptionsDialog({
  room,
  open,
  sensitivity,
  moveSpeed,
  coarsePointer,
  onSensitivityChange,
  onMoveSpeedChange,
  onRecentre,
  onReset,
  onExplore,
  onClose,
}: OptionsDialogProps) {
  const exploreRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) exploreRef.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#0b0b12]/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-labelledby="options-title"
        onClick={(event) => event.stopPropagation()}
        className="max-h-full w-full max-w-md overflow-y-auto rounded-3xl border border-[#f6ebdd]/10 bg-[#141420]/95 p-6 text-[#f6ebdd] shadow-2xl"
      >
        <p className="text-[0.6rem] font-semibold uppercase tracking-[0.4em] text-[#c99b52]">
          {room.eyebrow}
        </p>
        <h2 id="options-title" className="mt-2 font-serif text-3xl">
          {room.title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#f6ebdd]/70">
          {room.intro}
        </p>

        <div className="mt-5 space-y-4">
          <label className="block text-xs">
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-[#f6ebdd]/80">Look sensitivity</span>
              <span className="font-mono text-[0.65rem] text-[#f6ebdd]/55">
                {sensitivity.toFixed(2)}×
              </span>
            </span>
            <input
              type="range"
              min={0.25}
              max={2.5}
              step={0.05}
              value={sensitivity}
              onChange={(event) =>
                onSensitivityChange(Number(event.target.value))
              }
              className="mt-2 h-6 w-full accent-[#c99b52]"
            />
          </label>

          <label className="block text-xs">
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-[#f6ebdd]/80">WASD speed</span>
              <span className="font-mono text-[0.65rem] text-[#f6ebdd]/55">
                {moveSpeed.toFixed(1)} m/s
              </span>
            </span>
            <input
              type="range"
              min={1.2}
              max={6}
              step={0.1}
              value={moveSpeed}
              onChange={(event) => onMoveSpeedChange(Number(event.target.value))}
              className="mt-2 h-6 w-full accent-[#c99b52]"
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            ref={exploreRef}
            type="button"
            onClick={onExplore}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#c99b52] px-5 py-2 text-sm font-semibold text-[#201a13] transition hover:bg-[#f0c98a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6ebdd]"
          >
            Explore
            <span aria-hidden>→</span>
          </button>
          <button
            type="button"
            onClick={onRecentre}
            className="min-h-11 rounded-full border border-[#f6ebdd]/20 px-4 py-2 text-[0.65rem] uppercase tracking-[0.16em] text-[#f6ebdd]/75 transition hover:border-[#c99b52] hover:text-[#f6ebdd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6ebdd]"
          >
            Recentre view
          </button>
          <button
            type="button"
            onClick={onReset}
            className="min-h-11 rounded-full border border-[#f6ebdd]/20 px-4 py-2 text-[0.65rem] uppercase tracking-[0.16em] text-[#f6ebdd]/75 transition hover:border-[#c99b52] hover:text-[#f6ebdd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6ebdd]"
          >
            Reset
          </button>
        </div>

        <p className="mt-5 text-[0.65rem] leading-5 text-[#f6ebdd]/45">
          {coarsePointer
            ? "Drag to look around · Tap a photo for its caption · Tap the door to continue"
            : "WASD or arrow keys to walk · Mouse to look · E to enter · Esc for options"}
        </p>
      </div>
    </div>
  );
}
