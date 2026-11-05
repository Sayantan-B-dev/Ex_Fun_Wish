const DEFAULT_NAME = "Firstname Lastname";
const DEFAULT_DOB = "01/01/2026";

export const PROFILE = {
  name: process.env.NEXT_PUBLIC_PROFILE_NAME?.trim() || DEFAULT_NAME,
  dateOfBirth: process.env.NEXT_PUBLIC_PROFILE_DOB?.trim() || DEFAULT_DOB,
  aura: "Way Too High",
} as const;

export type LiveAge = {
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  milliseconds: number;
};

/** DD/MM/YYYY or YYYY-MM-DD, read as local midnight so the age is stable. */
export function parseDateOnly(value: string): Date | null {
  const text = value.trim();
  const dayFirst = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text);
  const yearFirst = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);

  let year: number;
  let month: number;
  let day: number;

  if (dayFirst) {
    day = Number(dayFirst[1]);
    month = Number(dayFirst[2]);
    year = Number(dayFirst[3]);
  } else if (yearFirst) {
    year = Number(yearFirst[1]);
    month = Number(yearFirst[2]);
    day = Number(yearFirst[3]);
  } else {
    return null;
  }

  const date = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

export const BIRTH_DATE = parseDateOnly(PROFILE.dateOfBirth);

function addMonthsClamped(date: Date, months: number): Date {
  const result = new Date(
    date.getFullYear(),
    date.getMonth(),
    1,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds(),
  );
  result.setMonth(result.getMonth() + months);

  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();
  result.setDate(Math.min(date.getDate(), lastDay));
  return result;
}

/**
 * Calendar-accurate age from a local-midnight birth date. The remaining clock
 * is the visitor's local time of day because the birth time is midnight.
 */
export function getLiveAge(birth: Date, now = new Date()): LiveAge {
  const empty: LiveAge = {
    years: 0,
    months: 0,
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    milliseconds: 0,
  };

  if (now.getTime() < birth.getTime()) return empty;

  let totalMonths =
    (now.getFullYear() - birth.getFullYear()) * 12 +
    (now.getMonth() - birth.getMonth());
  let anchor = addMonthsClamped(birth, totalMonths);

  // A short month clamps the anchor (31 Jan + 1 month is 28 Feb), so the
  // whole-month count is the last anchor that has actually passed.
  if (anchor.getTime() > now.getTime()) {
    totalMonths -= 1;
    if (totalMonths < 0) return empty;
    anchor = addMonthsClamped(birth, totalMonths);
  }

  const startDay = Date.UTC(
    anchor.getFullYear(),
    anchor.getMonth(),
    anchor.getDate(),
  );
  const endDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.max(0, Math.round((endDay - startDay) / 86_400_000));

  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    days,
    hours: now.getHours(),
    minutes: now.getMinutes(),
    seconds: now.getSeconds(),
    milliseconds: now.getMilliseconds(),
  };
}
