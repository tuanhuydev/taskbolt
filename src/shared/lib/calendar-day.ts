/*
 * Calendar days as "YYYY-MM-DD" text, the way time entries store them. They
 * name a day, not a moment. Never build one with `new Date("2026-12-14")` and
 * read it back locally: that is midnight UTC, the day before in the Americas.
 * The text sorts by date, so days compare with < and >.
 */

const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);

/** True for a day that exists, so not for 2026-02-30. */
export function isCalendarDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = utc(value);
  return !Number.isNaN(date.getTime()) && toDay(date) === value;
}

/** The day on the person's own calendar at a moment. */
export function localDay(now: Date): string {
  const pad = (value: number, length: number) => String(value).padStart(length, "0");
  return [
    pad(now.getFullYear(), 4),
    pad(now.getMonth() + 1, 2),
    pad(now.getDate(), 2),
  ].join("-");
}

export function addDays(day: string, days: number): string {
  const date = utc(day);
  date.setUTCDate(date.getUTCDate() + days);
  return toDay(date);
}

/** The Monday on or before `day`. Weeks start on Monday, as in mfex-api. */
export function mondayOf(day: string): string {
  return addDays(day, -((utc(day).getUTCDay() + 6) % 7));
}

export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

export function formatDay(
  day: string,
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(utc(day));
}

/** e.g. "14 – 20 Dec 2026", in the order the language uses. */
export function formatDayRange(
  from: string,
  to: string,
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).formatRange(
    utc(from),
    utc(to),
  );
}
