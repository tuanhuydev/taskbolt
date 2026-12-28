<template>
  <div ref="root" class="flex flex-col gap-4">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 class="text-2xl font-semibold">{{ t("timesheet.title") }}</h2>
        <p class="text-sm text-muted-foreground">{{ t("timesheet.subtitle") }}</p>
      </div>
      <p v-if="wide && ready" class="text-right">
        <span class="block text-[22px] font-bold leading-tight">{{ formatMinutes(week.weekTotal.value) }}</span>
        <span class="text-xs text-muted-foreground">
          {{ t(week.isCurrentWeek.value ? "timesheet.thisWeekTotal" : "timesheet.thatWeekTotal") }}
        </span>
      </p>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2" :class="{ 'w-full justify-between': !wide }">
        <Button
          type="button"
          variant="outline"
          class="size-10 shrink-0 p-0"
          :aria-label="t('timesheet.previousWeek')"
          @click="goTo(addDays(monday, -7))"
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <div class="text-center" aria-live="polite">
          <span class="block text-[15px] font-semibold">{{ range }}</span>
          <span v-if="!wide && ready" class="block text-xs text-muted-foreground">
            {{ formatMinutes(week.weekTotal.value) }}
            {{ t(week.isCurrentWeek.value ? "timesheet.thisWeekTotal" : "timesheet.thatWeekTotal") }}
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          class="size-10 shrink-0 p-0"
          :aria-label="t('timesheet.nextWeek')"
          :disabled="week.isCurrentWeek.value"
          @click="goTo(addDays(monday, 7))"
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <div class="flex flex-wrap gap-2">
        <Button
          v-if="!week.isCurrentWeek.value"
          type="button"
          variant="outline"
          class="h-10 normal-case"
          @click="goTo(week.currentMonday.value)"
        >
          {{ t("timesheet.thisWeek") }}
        </Button>
        <template v-if="wide && ready && !week.isLocked.value">
          <Button type="button" variant="outline" class="h-10 normal-case" @click="dialog = 'pick'">
            {{ t("timesheet.addTask") }}
          </Button>
          <Button type="button" class="h-10 normal-case" @click="logTime(null)">
            {{ t("timesheet.logTime") }}
          </Button>
        </template>
      </div>
    </div>

    <div
      v-if="week.loading.value"
      class="flex flex-col gap-4 rounded-xl border border-border bg-background p-4 dark:bg-card"
      role="status"
    >
      <span class="sr-only">{{ t("common.loading") }}</span>
      <span v-for="bone in ['w-3/5', 'w-2/5', 'w-1/2']" :key="bone" class="flex h-10 items-center">
        <span class="h-4 animate-pulse rounded-full bg-muted" :class="bone" />
      </span>
    </div>

    <div v-else-if="week.error.value" :class="BLANK" role="alert">
      <TriangleAlert class="size-6 text-muted-foreground" aria-hidden="true" />
      <p class="text-lg font-semibold">{{ t("timesheet.loadFailed") }}</p>
      <p class="text-[13px] text-muted-foreground">{{ t("timesheet.loadFailedHint") }}</p>
      <Button type="button" variant="outline" class="h-10 normal-case" @click="week.load">
        {{ t("timesheet.tryAgain") }}
      </Button>
    </div>

    <template v-else>
      <NoticeBar v-if="week.isLocked.value" tone="info" :icon="Lock">{{ t("timesheet.lockedWeek") }}</NoticeBar>
      <div v-if="week.problems.value.length" id="timesheet-problems" class="flex flex-col gap-2">
        <NoticeBar
          v-for="item in week.problems.value"
          :key="`${item.taskId}|${item.date}`"
          tone="danger"
          :action="item.problem.kind === 'failed' ? t('timesheet.retry') : undefined"
          @action="week.commitCell(item.taskId, item.date, item.text)"
        >
          {{ week.problemText(item) }}
        </NoticeBar>
      </div>
      <NoticeBar v-for="day in week.longDays.value" :key="day" tone="warn">
        {{ week.say("timesheet.longDay", { day: week.dayName(day) }) }}
      </NoticeBar>

      <DayList v-if="!wide" :selected="selectedDay" @select="pickedDay = $event" @log="logTime" />
      <div v-else-if="!week.rows.value.length" :class="BLANK">
        <Clock class="size-6 text-muted-foreground" aria-hidden="true" />
        <p class="text-lg font-semibold">{{ t("timesheet.emptyWeek") }}</p>
        <template v-if="!week.isLocked.value">
          <p class="text-[13px] text-muted-foreground">{{ t("timesheet.emptyWeekHint") }}</p>
          <Button type="button" class="h-10 normal-case" @click="dialog = 'pick'">
            {{ t("timesheet.addTask") }}
          </Button>
        </template>
      </div>
      <template v-else>
        <WeekGrid @log="logTime" @open-task="openTask" />
        <p v-if="!week.isLocked.value" class="text-[13px] text-muted-foreground">
          {{ t("timesheet.typingHint") }}
        </p>
      </template>
    </template>

    <!-- A bottom sheet on phones, a centred dialog above that. -->
    <Dialog :open="dialog !== null" @update:open="(open: boolean) => !open && closeDialog()">
      <DialogContent
        class="max-h-[90dvh] max-w-md max-sm:bottom-0 max-sm:top-auto max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-2xl max-sm:pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
      >
        <DialogHeader class="mb-4 flex-row items-center justify-between space-y-0">
          <DialogTitle class="text-[22px] font-semibold">
            {{ t(dialog === "pick" ? "timesheet.addTask" : "timesheet.logTime") }}
          </DialogTitle>
          <DialogClose as-child>
            <Button type="button" variant="ghost" class="size-9 p-0" :aria-label="t('timesheet.close')">
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </DialogHeader>
        <TaskPicker v-if="dialog === 'pick'" @pick="addTask" />
        <LogTimeForm
          v-else-if="dialog"
          :task-id="dialog.taskId"
          :date="dialog.date"
          @close="closeDialog"
        />
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useNow } from "@vueuse/core";
import { ChevronLeft, ChevronRight, Clock, Lock, TriangleAlert, X } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { useElementSize } from "@/shared/composables/useElementSize";
import { useProjectRouteSync } from "@/shared/composables/useProjectRouteSync";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { addDays, formatDayRange, isCalendarDay, localDay, mondayOf } from "@/shared/lib/calendar-day";
import { formatMinutes } from "@/shared/lib/duration";
import type { LoggedTask } from "@/shared/types/time-entry";
import DayList from "./DayList.vue";
import LogTimeForm from "./LogTimeForm.vue";
import NoticeBar from "./NoticeBar.vue";
import TaskPicker from "./TaskPicker.vue";
import WeekGrid from "./WeekGrid.vue";
import { provideMyWeek } from "./useMyWeek";

/** Seven day columns, a total and a readable task column. */
const GRID_MIN_WIDTH = 880;
const BLANK =
  "flex min-h-60 flex-col items-center justify-center gap-3 rounded-xl border border-border bg-background p-6 text-center dark:bg-card";

// The selected project only decides which tasks the picker offers first: a
// day has 24 hours across all projects, so the week always shows them all.
useProjectRouteSync();

const { t } = useTaskboltTranslation();
const route = useRoute();
const router = useRouter();

// Follows midnight, so a page left open doesn't keep yesterday as today.
const now = useNow({ interval: 30_000 });
const today = computed(() => localDay(now.value));

/** Any day in ?week= opens its week; nonsense and the future open this one. */
const monday = computed(() => {
  const current = mondayOf(today.value);
  const asked = route.query.week;
  if (!isCalendarDay(asked)) return current;
  const week = mondayOf(asked);
  return week > current ? current : week;
});

const week = provideMyWeek(monday, today);
const ready = computed(() => !week.loading.value && !week.error.value);

const range = computed(() => {
  void t("timesheet.title"); // Follow a language change.
  return formatDayRange(monday.value, addDays(monday.value, 6), week.locale(), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
});

const root = useTemplateRef<HTMLElement>("root");
const { width } = useElementSize(root, { width: window.innerWidth, height: 600 });
const wide = computed(() => width.value >= GRID_MIN_WIDTH);

const pickedDay = ref<string | null>(null);
const defaultDay = computed(() => (week.isCurrentWeek.value ? today.value : monday.value));
const selectedDay = computed(() =>
  pickedDay.value && week.days.value.includes(pickedDay.value) ? pickedDay.value : defaultDay.value,
);
watch(monday, () => {
  pickedDay.value = null;
});

function goTo(day: string) {
  const { week: _, ...query } = route.query;
  if (day < week.currentMonday.value) query.week = day;
  void router.push({ name: "timesheet", params: route.params, query });
}

const dialog = ref<"pick" | { taskId: string | null; date: string } | null>(null);
const closeDialog = () => {
  dialog.value = null;
};

function logTime(taskId: string | null) {
  dialog.value = { taskId, date: wide.value ? defaultDay.value : selectedDay.value };
}

function addTask(task: LoggedTask) {
  week.addTask(task);
  closeDialog();
}

function openTask(task: LoggedTask) {
  void router.push({
    name: "task-detail",
    params: { projectId: task.projectId ?? undefined, taskId: task.id },
  });
}
</script>
