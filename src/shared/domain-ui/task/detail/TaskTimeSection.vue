<template>
  <section class="space-y-2" :aria-label="t('taskTime.label')">
    <span class="block text-xs font-medium text-muted-foreground">{{ t("taskTime.label") }}</span>

    <div v-if="failed" class="space-y-2" role="alert">
      <p class="text-sm text-muted-foreground">{{ t("taskTime.loadFailed") }}</p>
      <Button type="button" variant="outline" size="sm" class="normal-case" @click="load">
        {{ t("timesheet.tryAgain") }}
      </Button>
    </div>
    <div v-else-if="!time" class="h-7 w-20 animate-pulse rounded-md bg-muted" role="status">
      <span class="sr-only">{{ t("common.loading") }}</span>
    </div>

    <template v-else>
      <p class="text-[22px] font-bold leading-tight">
        {{ time.totalMinutes ? formatMinutes(time.totalMinutes) : t("taskTime.none") }}
      </p>

      <div v-if="time.people?.length" class="space-y-1 text-[13px]">
        <span class="block text-xs font-semibold text-muted-foreground">{{ t("taskTime.byPerson") }}</span>
        <dl class="space-y-1">
          <div v-for="person in time.people" :key="person.userId" class="flex justify-between gap-2">
            <dt class="truncate" :title="person.name ?? undefined">
              {{ person.name ?? t("taskTime.removedUser") }}
            </dt>
            <dd class="shrink-0 font-semibold">{{ formatMinutes(person.minutes) }}</dd>
          </div>
        </dl>
      </div>

      <div v-if="time.mine.length" class="text-[13px]">
        <div class="flex justify-between gap-2 py-1 font-semibold">
          <span>{{ t("taskTime.you") }}</span>
          <span>{{ formatMinutes(myMinutes) }}</span>
        </div>
        <component
          :is="canChange(entry) ? 'button' : 'div'"
          v-for="entry in shownEntries"
          :key="entry.id"
          :type="canChange(entry) ? 'button' : undefined"
          class="flex w-full items-center justify-between gap-2 rounded-sm py-1 text-left"
          :class="{
            'hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring':
              canChange(entry),
          }"
          :title="entry.note ?? undefined"
          @click="canChange(entry) && (logDate = entry.date)"
        >
          <span class="flex items-center gap-1.5 text-muted-foreground">
            {{ dayName(entry.date) }}
            <template v-if="entry.note">
              <NoteDot />
              <span class="sr-only">{{ t("timesheet.hasNote") }}</span>
            </template>
          </span>
          <span class="font-semibold">{{ formatMinutes(entry.minutes) }}</span>
        </component>
        <button
          v-if="time.mine.length > SHOWN"
          type="button"
          class="rounded-sm py-1 font-semibold text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          :aria-expanded="showAll"
          @click="showAll = !showAll"
        >
          {{ t(showAll ? "taskTime.showLess" : "taskTime.showAll") }}
        </button>
      </div>

      <Button
        v-if="time.canLog"
        type="button"
        variant="outline"
        size="sm"
        class="w-full normal-case"
        @click="logDate = today"
      >
        {{ t("timesheet.logTime") }}
      </Button>
      <p v-else class="text-[13px] text-muted-foreground">{{ t("taskTime.viewOnly") }}</p>
    </template>

    <TaskTimeDialog
      v-if="logDate"
      :task="task"
      :date="logDate"
      @saved="load"
      @close="logDate = null"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Button } from "@/shared/components/ui/button";
import { useApiClient, useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { earliestEditableDay, NoteDot, TaskTimeDialog, useToday } from "@/shared/domain-ui/time";
import { formatDay } from "@/shared/lib/calendar-day";
import { formatMinutes } from "@/shared/lib/duration";
import { getTaskTime } from "@/shared/services/time-entry.service";
import type { Task } from "@/shared/types/task";
import type { TaskTime, TimeEntry } from "@/shared/types/time-entry";

/** Entries listed before "Show all". */
const SHOWN = 3;

const props = defineProps<{ task: Task }>();

const apiClient = useApiClient();
const { t, i18n } = useTaskboltTranslation();
const today = useToday();

const time = ref<TaskTime | null>(null);
const failed = ref(false);
const showAll = ref(false);
/** The day the Log time form is open on. */
const logDate = ref<string | null>(null);

// Only the answer to the latest request counts: the drawer can switch tasks.
let loadSeq = 0;
async function load() {
  if (!apiClient) return;
  const seq = ++loadSeq;
  failed.value = false;
  try {
    const result = await getTaskTime(apiClient, props.task.id);
    if (seq === loadSeq) time.value = result;
  } catch (error) {
    if (seq !== loadSeq) return;
    console.error("Error loading time on task:", error);
    failed.value = true;
  }
}

watch(
  () => props.task.id,
  () => {
    time.value = null;
    showAll.value = false;
    logDate.value = null;
    void load();
  },
  { immediate: true },
);

const myMinutes = computed(() =>
  (time.value?.mine ?? []).reduce((sum, { minutes }) => sum + minutes, 0),
);
const shownEntries = computed(() =>
  showAll.value ? (time.value?.mine ?? []) : (time.value?.mine ?? []).slice(0, SHOWN),
);

/** Losing access doesn't stop anyone from removing their own time. */
const canChange = ({ date }: TimeEntry) =>
  date >= earliestEditableDay(today.value) && date <= today.value;

const dayName = (day: string) =>
  formatDay(day, i18n?.language, { weekday: "short", day: "numeric", month: "short" });
</script>
