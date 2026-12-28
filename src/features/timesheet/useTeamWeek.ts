import { computed, ref, shallowRef, watch, type Ref } from "vue";
import { useApiClient } from "@/shared/composables/useShellServices";
import { addDays, weekDays } from "@/shared/lib/calendar-day";
import { getTeamTime } from "@/shared/services/time-entry.service";
import type { TeamMember, TeamTime } from "@/shared/types/time-entry";

/** Minutes for each day of the week, and their sum. */
export interface WeekMinutes {
  days: number[];
  total: number;
}

export interface TeamTaskRow extends WeekMinutes {
  id: string;
  title: string;
  deleted: boolean;
}

export interface TeamRow extends WeekMinutes, TeamMember {
  tasks: TeamTaskRow[];
}

/** Everyone's time on one project for one week. */
export function useTeamWeek(projectId: Ref<string>, monday: Ref<string>) {
  const apiClient = useApiClient();

  const time = shallowRef<TeamTime | null>(null);
  const loading = ref(true);
  const error = ref(false);
  const days = computed(() => weekDays(monday.value));

  // Only the latest request counts: weeks and projects can change quickly.
  let loadSeq = 0;
  async function load() {
    if (!apiClient) return;
    const seq = ++loadSeq;
    loading.value = true;
    error.value = false;
    try {
      const result = await getTeamTime(
        apiClient,
        projectId.value,
        monday.value,
        addDays(monday.value, 6),
      );
      if (seq === loadSeq) time.value = result;
    } catch (reason) {
      if (seq !== loadSeq) return;
      console.error("Error loading team time:", reason);
      time.value = null;
      error.value = true;
    } finally {
      if (seq === loadSeq) loading.value = false;
    }
  }
  watch([projectId, monday], load, { immediate: true });

  function sum(entries: { date: string; minutes: number }[]): WeekMinutes {
    const minutes = days.value.map((day) =>
      entries.reduce((total, entry) => total + (entry.date === day ? entry.minutes : 0), 0),
    );
    return { days: minutes, total: minutes.reduce((total, day) => total + day, 0) };
  }

  /** By name, with people who logged nothing at the end. */
  const rows = computed<TeamRow[]>(() => {
    if (!time.value) return [];
    const { people, tasks, entries } = time.value;
    return people
      .map((person) => {
        const own = entries.filter(({ userId }) => userId === person.userId);
        return {
          ...person,
          ...sum(own),
          tasks: tasks
            .map(({ id, title, state }) => ({
              id,
              title,
              deleted: state === "deleted",
              ...sum(own.filter(({ taskId }) => taskId === id)),
            }))
            .filter(({ total }) => total),
        };
      })
      .sort(
        (a, b) =>
          Number(!a.total) - Number(!b.total) ||
          Number(!a.name) - Number(!b.name) ||
          (a.name ?? "").localeCompare(b.name ?? ""),
      );
  });
  const totals = computed(() => sum(time.value?.entries ?? []));
  const projectName = computed(() => time.value?.project.name ?? null);

  return { days, rows, totals, projectName, loading, error, load };
}
