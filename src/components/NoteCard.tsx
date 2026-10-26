"use client";

import { useEffect } from "react";
import type { NoteContent } from "@/content/rooms";

type NoteCardProps = {
  note: NoteContent;
  onClose: () => void;
};

/**
 * The message of a sticky note, read as a card. The pointer is free while this
 * is open, so the corner button is the real way out; Esc and F match the rest
 * of the room's controls.
 */
export function NoteCard({ note, onClose }: NoteCardProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.code !== "KeyF") return;
      // Holding F must not open and close the card in one press.
      if (event.repeat) return;
      event.preventDefault();
      onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-[#0b0b12]/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-card-label"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="glass relative w-full max-w-md rounded-lg p-6 pr-14 text-[#f6ebdd]">
        <button
          type="button"
          aria-label="Close note"
          onClick={onClose}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-md border border-[#f6ebdd]/20 text-lg leading-none text-[#f6ebdd]/80 transition hover:border-[#c99b52] hover:text-[#f6ebdd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6ebdd]"
        >
          ×
        </button>

        <p
          id="note-card-label"
          className="text-[0.72rem] font-semibold uppercase tracking-[0.28em] text-[#c99b52]"
        >
          {note.label}
        </p>
        <p className="mt-3 font-display text-base leading-7 text-[#f6ebdd]/90">
          {note.message}
        </p>
      </div>
    </div>
  );
}
