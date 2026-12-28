<template>
  <div ref="root" class="flex flex-col gap-4">
    <BlankPanel
      v-if="!projectId"
      :title="t('timesheet.noProject')"
      :hint="t('timesheet.noProjectHint')"
    />
    <TeamWeek v-else-if="teamProject" v-bind="view" :project-id="teamProject" @week="goTo" @tab="openTab" />
    <MyWeek v-else v-bind="view" @week="goTo" @tab="openTab" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue";
import { useRoute, useRouter, type LocationQueryRaw } from "vue-router";
import { useElementSize } from "@/shared/composables/useElementSize";
import { useProjectContext } from "@/shared/composables/useProject";
import { useProjectRouteSync } from "@/shared/composables/useProjectRouteSync";
import { useApiClient, useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { useToday } from "@/shared/domain-ui/time";
import { isCalendarDay, mondayOf } from "@/shared/lib/calendar-day";
import { getTimeEntryAccess } from "@/shared/services/time-entry.service";
import BlankPanel from "./BlankPanel.vue";
import MyWeek from "./MyWeek.vue";
import TeamWeek from "./TeamWeek.vue";
import type { TimesheetTab, WeekViewProps } from "./weekView";

/** Seven day columns, a total and a readable first column. */
const GRID_MIN_WIDTH = 880;

// A timesheet belongs to a project: the personal workspace has none.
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

const { t } = useTaskboltTranslation();
const { selectedProjectId } = useProjectContext();
// The URL gains the selected project just after mount; don't flash "none".
const projectId = computed(
  () => (route.params.projectId as string | undefined) || selectedProjectId.value,
);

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
