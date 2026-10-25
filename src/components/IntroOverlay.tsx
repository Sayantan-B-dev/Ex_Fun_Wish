"use client";

type IntroOverlayProps = {
  eyebrow: string;
  title: string;
  visible: boolean;
};

/**
 * The HTML half of the intro: plain markup and CSS, shown before the first 3D
 * frame and faded out once the room is drawable. Replace this file to change
 * the intro without touching room geometry.
 */
export function IntroOverlay({ eyebrow, title, visible }: IntroOverlayProps) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-[#0d0d16] px-6 text-center transition-opacity duration-500 ease-out motion-reduce:transition-none ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <span className="h-px w-14 bg-[#c99b52]/70" />
      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.42em] text-[#c99b52]">
        {eyebrow}
      </p>
      <p className="font-serif text-4xl text-[#f6ebdd] sm:text-5xl">{title}</p>
      <p className="text-[0.65rem] uppercase tracking-[0.3em] text-[#f6ebdd]/45">
        Lighting the room
      </p>
    </div>
  );
}
