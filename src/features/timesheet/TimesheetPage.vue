<template>
  <div ref="root" class="flex flex-col gap-4">
    <TeamWeek v-if="teamProject" v-bind="view" :project-id="teamProject" @week="goTo" @tab="openTab" />
    <MyWeek v-else v-bind="view" @week="goTo" @tab="openTab" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue";
import { useRoute, useRouter, type LocationQueryRaw } from "vue-router";
import { useElementSize } from "@/shared/composables/useElementSize";
import { useProjectRouteSync } from "@/shared/composables/useProjectRouteSync";
import { useApiClient } from "@/shared/composables/useShellServices";
import { useToday } from "@/shared/domain-ui/time";
import { isCalendarDay, mondayOf } from "@/shared/lib/calendar-day";
import { getTimeEntryAccess } from "@/shared/services/time-entry.service";
import MyWeek from "./MyWeek.vue";
import TeamWeek from "./TeamWeek.vue";
import type { TimesheetTab, WeekViewProps } from "./weekView";

/** Seven day columns, a total and a readable first column. */
const GRID_MIN_WIDTH = 880;

// My week shows every project, because a day has 24 hours across all of
// them; there the selected project only decides which tasks are offered
// first. The Team tab is about the selected project.
useProjectRouteSync();

const apiClient = useApiClient();
const route = useRoute();
const router = useRouter();
const today = useToday();

/** Any day in ?week= opens its week; nonsense and the future open this one. */
const monday = computed(() => {
  const current = mondayOf(today.value);
  const asked = route.query.week;
  if (!isCalendarDay(asked)) return current;
  const week = mondayOf(asked);
  return week > current ? current : week;
});

const projectId = computed(() => (route.params.projectId as string | undefined) || null);

/** Null while unknown. The API decides; the project role here can't tell. */
const canViewTeam = ref<boolean | null>(null);
watch(
  projectId,
  async (id) => {
    canViewTeam.value = id ? null : false;
    if (!id || !apiClient) return;
    // When this fails a linked Team tab still opens, and says what is wrong.
    const access = await getTimeEntryAccess(apiClient, id).catch(() => null);
    if (id === projectId.value) canViewTeam.value = access?.canViewTeam ?? null;
  },
  { immediate: true },
);

/** The project whose team is shown, or null for My week. */
const teamProject = computed(() =>
  route.query.tab === "team" && canViewTeam.value !== false ? projectId.value : null,
);

const root = useTemplateRef<HTMLElement>("root");
const { width } = useElementSize(root, { width: window.innerWidth, height: 600 });

const view = computed<WeekViewProps>(() => ({
  monday: monday.value,
  today: today.value,
  wide: width.value >= GRID_MIN_WIDTH,
  showTeam: canViewTeam.value === true || !!teamProject.value,
}));

function open(query: LocationQueryRaw) {
  void router.push({ name: "timesheet", params: route.params, query });
}

function goTo(day: string) {
  const { week: _, ...query } = route.query;
  open(day < mondayOf(today.value) ? { ...query, week: day } : query);
}

function openTab(tab: TimesheetTab) {
  const { tab: _, ...query } = route.query;
  open(tab === "team" ? { ...query, tab } : query);
}
</script>
