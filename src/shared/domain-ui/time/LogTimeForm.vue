<template>
  <div v-if="picking" class="flex min-h-0 flex-col gap-3">
    <TaskPicker @pick="pick" />
    <Button type="button" variant="outline" class="self-end" @click="picking = false">
      {{ t("common.back") }}
    </Button>
  </div>
  <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="submit">
    <div>
      <span id="log-task" class="mb-1.5 block text-[13px] font-semibold">{{ t("timesheet.task") }}</span>
      <button
        type="button"
        class="flex min-h-12 w-full items-center justify-between gap-2 rounded-md border border-input px-3 py-1.5 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        :class="{ 'opacity-70': clearOnly }"
        aria-labelledby="log-task log-task-value"
        :disabled="lockTask || (clearOnly && !!props.taskId)"
        @click="picking = true"
      >
        <span id="log-task-value" class="min-w-0 flex-1">
          <TaskLabel v-if="task" :task="task" />
          <span v-else class="text-sm text-muted-foreground">{{ t("timesheet.chooseTask") }}</span>
        </span>
        <ChevronDown v-if="!lockTask" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
      <p v-if="showErrors && !task" class="mt-1 text-xs text-destructive">
        {{ t("timesheet.taskRequired") }}
      </p>
    </div>

    <div class="grid grid-cols-2 gap-3">
      <div class="min-w-0">
        <label for="log-date" class="mb-1.5 block text-[13px] font-semibold">{{ t("timesheet.date") }}</label>
        <Input
          id="log-date"
          v-model="day"
          type="date"
          class="h-10 dark:scheme-dark"
          :min="week.earliestDay.value"
          :max="week.today.value"
          :disabled="clearOnly && !!props.taskId"
        />
      </div>
      <div class="min-w-0">
        <label for="log-time" class="mb-1.5 block text-[13px] font-semibold">{{ t("timesheet.time") }}</label>
        <Input
          id="log-time"
          v-model="time"
          :data-autofocus="task ? '' : undefined"
          type="text"
          autocomplete="off"
          class="h-10"
          :class="{ 'border-destructive': timeError }"
          :placeholder="t('timesheet.timePlaceholder')"
          :aria-invalid="!!timeError"
          :aria-describedby="timeError ? 'log-time-error' : undefined"
          :disabled="clearOnly"
          @update:model-value="onTyped"
        />
        <p v-if="timeError" id="log-time-error" class="mt-1 text-xs text-destructive">{{ timeError }}</p>
      </div>
    </div>

    <p v-if="checking" class="text-xs text-muted-foreground" role="status">{{ t("common.loading") }}</p>
    <NoticeBar v-else-if="checkFailed" tone="danger" :action="t('timesheet.tryAgain')" @action="checkDay">
      {{ t("timesheet.dayFailed") }}
    </NoticeBar>
    <NoticeBar v-else-if="clearOnly" tone="info">{{ t(existing ? "timesheet.clearOnlyHint" : "timesheet.cannotLog") }}</NoticeBar>
    <NoticeBar v-else-if="existing" tone="info">
      {{ week.say("timesheet.replaces", { time: formatMinutes(existing.minutes) }) }}
    </NoticeBar>

    <div>
      <label for="log-note" class="mb-1.5 block text-[13px] font-semibold">{{ t("timesheet.note") }}</label>
      <Input
        id="log-note"
        v-model="note"
        type="text"
        class="h-10"
        maxlength="500"
        :placeholder="t('timesheet.notePlaceholder')"
        :disabled="clearOnly"
        @update:model-value="noteTyped = true"
      />
    </div>

    <NoticeBar v-if="problem" tone="danger">
      {{ week.problemText({ date: day, text: time, problem }) }}
    </NoticeBar>

    <div class="flex flex-col gap-2 sm:flex-row-reverse sm:items-center">
      <Button v-if="!clearOnly" type="submit" class="h-12 sm:h-9" :disabled="busy || checking || checkFailed">
        {{ t("common.save") }}
      </Button>
      <Button type="button" variant="outline" class="h-12 sm:h-9" @click="emit('close')">
        {{ t("common.cancel") }}
      </Button>
      <Button
        v-if="existing"
        type="button"
        variant="ghost"
        class="h-12 text-destructive hover:text-destructive sm:mr-auto sm:h-9"
        :disabled="busy"
        @click="remove"
      >
        {{ t("timesheet.remove") }}
      </Button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { ChevronDown } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { useTaskboltTranslation, useToast } from "@/shared/composables/useShellServices";
import { isCalendarDay } from "@/shared/lib/calendar-day";
import { formatMinutes, parseDuration } from "@/shared/lib/duration";
import type { LoggedTask } from "@/shared/types/time-entry";
import NoticeBar from "./NoticeBar.vue";
import TaskLabel from "./TaskLabel.vue";
import TaskPicker from "./TaskPicker.vue";
import { useMyWeek, type Problem } from "./useMyWeek";

const props = defineProps<{
  taskId: string | null;
  date: string;
  /** Opened from a task, so there is nothing to choose. */
  lockTask?: boolean;
}>();
const emit = defineEmits<{ saved: []; close: [] }>();

const { t } = useTaskboltTranslation();
const toast = useToast();
const week = useMyWeek();

const task = ref<LoggedTask | null>(props.taskId ? (week.tasks.get(props.taskId) ?? null) : null);
const day = ref(props.date);
const time = ref("");
const note = ref("");
const timeTyped = ref(false);
const noteTyped = ref(false);
const picking = ref(false);
const busy = ref(false);
const checking = ref(false);
const checkFailed = ref(false);
const showErrors = ref(false);
const problem = ref<Problem | null>(null);

const existing = computed(() => (task.value ? week.entryOf(task.value.id, day.value) : null));
const clearOnly = computed(() => !!task.value && week.modeOf(task.value) === "clear");

/** The day may be in a week that isn't loaded, and may already have time. */
async function checkDay() {
  const asked = day.value;
  problem.value = null;
  checkFailed.value = false;
  if (!isCalendarDay(asked)) return;
  checking.value = true;
  try {
    await Promise.all([week.ensureDay(asked), week.checkAccess(task.value?.projectId ?? null)]);
  } catch {
    if (asked === day.value) checkFailed.value = true;
  } finally {
    if (asked === day.value) checking.value = false;
  }
}
watch([day, () => task.value?.id], checkDay, { immediate: true });

// Start from what is there, without touching what was typed.
watch(
  existing,
  (entry) => {
    if (!timeTyped.value) time.value = entry ? formatMinutes(entry.minutes) : "";
    if (!noteTyped.value) note.value = entry?.note ?? "";
  },
  { immediate: true },
);

const minutes = computed(() => parseDuration(time.value));
const timeError = computed(() => {
  if (problem.value?.kind === "overDay") {
    return week.say("timesheet.atMost", { max: formatMinutes(problem.value.maxMinutes) });
  }
  if (!showErrors.value) return "";
  if (minutes.value === null) return t("timesheet.timeInvalid");
  return minutes.value ? "" : t("timesheet.timeRequired");
});

const focusTime = () => document.getElementById("log-time")?.focus();

function onTyped() {
  timeTyped.value = true;
  problem.value = null;
}

function pick(picked: LoggedTask) {
  week.rememberTask(picked);
  task.value = picked;
  picking.value = false;
  void nextTick(focusTime);
}

async function submit() {
  showErrors.value = true;
  if (!task.value || !minutes.value || !isCalendarDay(day.value) || busy.value) return;
  if (await store(minutes.value, note.value.trim() || null)) {
    toast.success(
      week.say("timesheet.saved", {
        time: formatMinutes(minutes.value),
        day: week.dayName(day.value),
      }),
    );
    emit("close");
  }
}

async function remove() {
  if (await store(0)) {
    toast.success(t("timesheet.removed"));
    emit("close");
  }
}

async function store(value: number, text?: string | null): Promise<boolean> {
  if (!task.value) return false;
  busy.value = true;
  problem.value = await week.save(task.value.id, day.value, value, text);
  busy.value = false;
  if (problem.value) return false;
  week.resetCell(task.value.id, day.value);
  emit("saved");
  return true;
}
</script>
