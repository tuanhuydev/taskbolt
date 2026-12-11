import { SprintStatus } from "@/shared/types/sprint";

// Active sprints surface first (what you're working on now), then planned,
// then completed last — shared so the backlog grouping order stays
// configurable in one place rather than redefined per page.
export const SPRINT_STATUS_ORDER: Record<SprintStatus, number> = {
  [SprintStatus.ACTIVE]: 0,
  [SprintStatus.PLANNED]: 1,
  [SprintStatus.COMPLETED]: 2,
};

const MS_PER_DAY = 86_400_000;

// Calendar day of an end date as a UTC-midnight timestamp. Date-only strings
// ("2024-01-14") are taken as written; full timestamps use the viewer's local
// calendar day so "ends today" matches what the user sees on their clock.
function calendarDayOf(value: string): number {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    return Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  const date = new Date(value);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Calendar days remaining in a sprint, counting today (a sprint ending today
 * has 1 day left). Never negative; 0 when there is no (valid) end date or the
 * sprint has ended.
 */
export function sprintDaysLeft(
  endDate: string | null | undefined,
  now: Date = new Date(),
): number {
  if (!endDate) return 0;
  const end = calendarDayOf(endDate);
  if (Number.isNaN(end)) return 0;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((end - today) / MS_PER_DAY) + 1);
}
