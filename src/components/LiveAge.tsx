"use client";

import { useEffect, useRef } from "react";
import { CONTENT } from "@/content/config";
import { BIRTH_DATE, PROFILE, getLiveAge } from "@/content/profile";

type LiveAgeProps = {
  layout?: "row" | "stacked";
  compact?: boolean;
  dense?: boolean;
  className?: string;
};

function two(value: number) {
  return String(value).padStart(2, "0");
}

const ZERO_AGE = "00y00m00d";
const ZERO_TIME = "00h00m00s";
const ZERO_MS = "000ms";

export function LiveAge({
  layout = "stacked",
  compact = false,
  dense = false,
  className = "",
}: LiveAgeProps) {
  const ageRef = useRef<HTMLSpanElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const msRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const birth = BIRTH_DATE;
    if (!birth) {
      if (ageRef.current) ageRef.current.textContent = "—";
      if (timeRef.current) timeRef.current.textContent = "—";
      if (msRef.current) msRef.current.textContent = "—";
      return;
    }

    let frame = 0;
    const tick = () => {
      const age = getLiveAge(birth);

      if (ageRef.current) {
        ageRef.current.textContent = `${two(age.years)}y${two(age.months)}m${two(
          age.days,
        )}d`;
      }
      if (timeRef.current) {
        timeRef.current.textContent = `${two(age.hours)}h${two(age.minutes)}m${two(
          age.seconds,
        )}s`;
      }
      if (msRef.current) {
        msRef.current.textContent = `${String(age.milliseconds).padStart(3, "0")}ms`;
      }

      frame = requestAnimationFrame(tick);
    };

    tick();
    return () => cancelAnimationFrame(frame);
  }, []);

  const rowSize = compact
    ? "text-[0.6rem]"
    : dense
      ? "text-[0.68rem] sm:text-[0.7rem]"
      : "text-[0.8rem] sm:text-[0.82rem] lg:text-[0.95rem]";
  const stackedSize = compact
    ? "text-[0.66rem] leading-[1.4]"
    : "text-[0.9rem] leading-[1.45]";
  const box =
    "flex min-w-0 items-center justify-center rounded-sm border border-[#e4b96b]/20 bg-[#0b0b12]/45 px-1 py-0.5 text-center";

  return (
    <div
      className={`pointer-events-none select-none text-center font-mono tabular-nums text-[#e4b96b] ${className}`}
      title={`${CONTENT.ui.profileFacts.liveAge} since ${PROFILE.dateOfBirth}`}
    >
      <span className="sr-only">
        {CONTENT.ui.profileFacts.liveAge} since {PROFILE.dateOfBirth}
      </span>
      {layout === "row" ? (
        <div className={`grid w-full grid-cols-3 gap-1 ${rowSize}`}>
          <span className={box}>
            <span ref={ageRef} aria-hidden>
              {ZERO_AGE}
            </span>
          </span>
          <span className={box}>
            <span ref={timeRef} aria-hidden>
              {ZERO_TIME}
            </span>
          </span>
          <span className={box}>
            <span ref={msRef} aria-hidden>
              {ZERO_MS}
            </span>
          </span>
        </div>
      ) : (
        <div className={`flex flex-col gap-0.5 ${stackedSize}`}>
          <span ref={ageRef} aria-hidden className="block">
            {ZERO_AGE}
          </span>
          <span ref={timeRef} aria-hidden className="block">
            {ZERO_TIME}
          </span>
          <span ref={msRef} aria-hidden className="block">
            {ZERO_MS}
          </span>
        </div>
      )}
    </div>
  );
}
