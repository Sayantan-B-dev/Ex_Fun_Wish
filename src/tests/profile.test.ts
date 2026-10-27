import { describe, expect, it } from "vitest";
import {
  BIRTH_DATE,
  PROFILE,
  getLiveAge,
  parseDateOnly,
} from "../content/profile";

describe("profile dates", () => {
  it("reads day-first and ISO dates as local midnight", () => {
    const dayFirst = parseDateOnly("28/10/2005");
    const yearFirst = parseDateOnly("2005-10-28");

    expect(dayFirst).not.toBeNull();
    expect(dayFirst?.getFullYear()).toBe(2005);
    expect(dayFirst?.getMonth()).toBe(9);
    expect(dayFirst?.getDate()).toBe(28);
    expect(dayFirst?.getHours()).toBe(0);
    expect(dayFirst?.getTime()).toBe(yearFirst?.getTime());
  });

  it("rejects impossible or unsupported dates", () => {
    for (const value of ["31/02/2005", "2005-02-30", "28/10/05", "", "soon"]) {
      expect(parseDateOnly(value)).toBeNull();
    }
  });

  it("derives the birth date from the configured profile", () => {
    expect(PROFILE.name.trim().length).toBeGreaterThan(0);
    expect(PROFILE.aura).toBe("Way Too High");
    expect(BIRTH_DATE).not.toBeNull();
    expect(BIRTH_DATE?.getTime()).toBe(
      parseDateOnly(PROFILE.dateOfBirth)?.getTime(),
    );
  });
});

describe("live age", () => {
  const birth = new Date(2005, 9, 28);

  it("counts whole months, days and the local clock", () => {
    const age = getLiveAge(birth, new Date(2026, 9, 27, 22, 15, 3, 456));

    expect(age).toEqual({
      years: 20,
      months: 11,
      days: 29,
      hours: 22,
      minutes: 15,
      seconds: 3,
      milliseconds: 456,
    });
  });

  it("rolls over at local midnight on the birthday", () => {
    expect(getLiveAge(birth, new Date(2026, 9, 28, 0, 0, 0, 0))).toEqual({
      years: 21,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      milliseconds: 0,
    });

    const later = getLiveAge(birth, new Date(2026, 9, 28, 13, 5, 9, 42));
    expect(later.years).toBe(21);
    expect(later.months).toBe(0);
    expect(later.days).toBe(0);
    expect(later.hours).toBe(13);
    expect(later.minutes).toBe(5);
    expect(later.seconds).toBe(9);
    expect(later.milliseconds).toBe(42);
  });

  it("returns zero before birth", () => {
    expect(getLiveAge(birth, new Date(2005, 9, 27, 23, 59, 59, 999))).toEqual({
      years: 0,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      milliseconds: 0,
    });
  });

  it("uses the last month anchor that has passed on short months", () => {
    const jan31 = new Date(2005, 0, 31);

    const march = getLiveAge(jan31, new Date(2026, 2, 1, 0, 0, 0, 0));
    expect([march.years, march.months, march.days]).toEqual([21, 1, 1]);

    const april = getLiveAge(jan31, new Date(2026, 3, 30, 0, 0, 0, 0));
    expect([april.years, april.months, april.days]).toEqual([21, 3, 0]);
  });
});
