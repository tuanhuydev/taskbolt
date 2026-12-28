import { describe, expect, it } from "vitest";
import {
  addDays,
  formatDay,
  formatDayRange,
  isCalendarDay,
  localDay,
  mondayOf,
  weekDays,
} from "@/shared/lib/calendar-day";

describe("calendar days", () => {
  it("accepts only days that exist", () => {
    expect(isCalendarDay("2026-12-28")).toBe(true);
    expect(isCalendarDay("2028-02-29")).toBe(true);
    for (const value of ["2026-02-30", "2026-1-1", "today", "", null, undefined, ["2026-12-28"]]) {
      expect(isCalendarDay(value)).toBe(false);
    }
  });

  it("starts weeks on Monday, across a year", () => {
    expect(mondayOf("2026-12-28")).toBe("2026-12-28");
    expect(mondayOf("2027-01-03")).toBe("2026-12-28");
    expect(weekDays("2026-12-28").at(-1)).toBe("2027-01-03");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("takes the day from the local clock", () => {
    expect(localDay(new Date(2026, 11, 28, 0, 5))).toBe("2026-12-28");
    expect(localDay(new Date(2026, 11, 28, 23, 55))).toBe("2026-12-28");
  });

  it("formats the day it names, whatever the time zone", () => {
    expect(formatDay("2026-12-14", "en-GB", { day: "numeric", month: "short" })).toBe("14 Dec");
    expect(
      formatDayRange("2026-12-14", "2026-12-20", "en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    ).toMatch(/^14.+20 Dec 2026$/);
  });
});
