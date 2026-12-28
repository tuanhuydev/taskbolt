export const MINUTES_PER_DAY = 24 * 60;

/** "1h 30m", "45m" or "2h". Zero is "0h". */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours ? `${hours}h` : "", rest ? `${rest}m` : ""].filter(Boolean).join(" ") || "0h";
}

/**
 * Reads what people type for a length of time, to the nearest minute:
 * 1h 30m, 1h30, 90m, 1:30, 1.5 or 1,5. A bare number means hours.
 * Blank is 0. Null when it can't be read.
 */
export function parseDuration(text: string): number | null {
  const value = text.trim().toLowerCase().replace(/,/g, ".");
  if (!value) return 0;

  const clock = /^(\d{1,2}):([0-5]\d)$/.exec(value);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);

  const minutes = /^(\d+)\s*m$/.exec(value);
  if (minutes) return Number(minutes[1]);

  const hours = /^(\d+(?:\.\d+)?|\.\d+)\s*h?$/.exec(value);
  if (hours) return Math.round(Number(hours[1]) * 60);

  const both = /^(\d+)\s*h\s*([0-5]?\d)\s*m?$/.exec(value);
  if (both) return Number(both[1]) * 60 + Number(both[2]);

  return null;
}
