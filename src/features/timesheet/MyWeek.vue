<template>
  <WeekHeader
    v-bind="props"
    tab="mine"
    :subtitle="t('timesheet.subtitle')"
    :total="ready ? week.weekTotal.value : null"
    @week="emit('week', $event)"
    @tab="emit('tab', $event)"
  >
    <template v-if="wide && ready && !week.isLocked.value">
      <Button type="button" variant="outline" class="h-10 normal-case" @click="dialog = 'pick'">
        {{ t("timesheet.addTask") }}
      </Button>
      <Button type="button" class="h-10 normal-case" @click="logTime(null)">
        {{ t("timesheet.logTime") }}
      </Button>
    </template>
  </WeekHeader>

  <LoadingPanel v-if="week.loading.value" />
  <BlankPanel
    v-else-if="week.error.value"
    failed
    :title="t('timesheet.loadFailed')"
    :hint="t('timesheet.loadFailedHint')"
  >
    <Button type="button" variant="outline" class="h-10 normal-case" @click="week.load">
      {{ t("timesheet.tryAgain") }}
    </Button>
  </BlankPanel>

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
    <BlankPanel
      v-else-if="!week.rows.value.length"
      :title="t('timesheet.emptyWeek')"
      :hint="week.isLocked.value ? undefined : t('timesheet.emptyWeekHint')"
    >
      <Button
        v-if="!week.isLocked.value"
        type="button"
        class="h-10 normal-case"
        @click="dialog = 'pick'"
      >
        {{ t("timesheet.addTask") }}
      </Button>
    </BlankPanel>
    <template v-else>
      <WeekGrid @log="logTime" @open-task="openTask" />
      <p v-if="!week.isLocked.value" class="text-[13px] text-muted-foreground">
        {{ t("timesheet.typingHint") }}
      </p>
    </template>
  </template>

  <TimeDialog
    :open="dialog !== null"
    :title="t(dialog === 'pick' ? 'timesheet.addTask' : 'timesheet.logTime')"
    @close="closeDialog"
  >
    <TaskPicker v-if="dialog === 'pick'" @pick="addTask" />
    <LogTimeForm
      v-else-if="dialog"
      :task-id="dialog.taskId"
      :date="dialog.date"
      @close="closeDialog"
    />
  </TimeDialog>
</template>

<script setup lang="ts">
import { computed, ref, toRef, watch } from "vue";
import { useRouter } from "vue-router";
import { Lock } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import { useProjectContext } from "@/shared/composables/useProject";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import {
  LogTimeForm,
  NoticeBar,
  provideMyWeek,
  TaskPicker,
  TimeDialog,
} from "@/shared/domain-ui/time";
import type { LoggedTask } from "@/shared/types/time-entry";
import BlankPanel from "./BlankPanel.vue";
import DayList from "./DayList.vue";
import LoadingPanel from "./LoadingPanel.vue";
import WeekGrid from "./WeekGrid.vue";
import WeekHeader from "./WeekHeader.vue";
import type { TimesheetTab, WeekViewProps } from "./weekView";

/** The signed-in person's own week in the selected project. */
const props = defineProps<WeekViewProps>();
const emit = defineEmits<{ week: [day: string]; tab: [tab: TimesheetTab] }>();

const { t } = useTaskboltTranslation();
const router = useRouter();

const { selectedProjectId } = useProjectContext();
const week = provideMyWeek(toRef(props, "monday"), toRef(props, "today"), {
  projectId: selectedProjectId,
});
const ready = computed(() => !week.loading.value && !week.error.value);

const pickedDay = ref<string | null>(null);
const defaultDay = computed(() => (week.isCurrentWeek.value ? props.today : props.monday));
const selectedDay = computed(() =>
  pickedDay.value && week.days.value.includes(pickedDay.value) ? pickedDay.value : defaultDay.value,
);
watch(
  () => props.monday,
  () => {
    pickedDay.value = null;
  },
);

const dialog = ref<"pick" | { taskId: string | null; date: string } | null>(null);
const closeDialog = () => {
  dialog.value = null;
};

function logTime(taskId: string | null) {
  dialog.value = { taskId, date: props.wide ? defaultDay.value : selectedDay.value };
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
