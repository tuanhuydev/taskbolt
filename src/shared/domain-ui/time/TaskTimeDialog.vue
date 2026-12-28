<template>
  <TimeDialog open :title="t('timesheet.logTime')" @close="emit('close')">
    <LogTimeForm :task-id="task.id" :date="date" lock-task @saved="emit('saved')" @close="emit('close')" />
  </TimeDialog>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { mondayOf } from "@/shared/lib/calendar-day";
import type { Task } from "@/shared/types/task";
import LogTimeForm from "./LogTimeForm.vue";
import TimeDialog from "./TimeDialog.vue";
import { provideMyWeek } from "./useMyWeek";
import { useToday } from "./useToday";

/** Logs time on one task from outside the timesheet. Mount it to open it. */
const props = defineProps<{ task: Task; date: string }>();
const emit = defineEmits<{ saved: []; close: [] }>();

const { t } = useTaskboltTranslation();
const today = useToday();
const week = provideMyWeek(
  computed(() => mondayOf(props.date)),
  today,
  { autoLoad: false },
);
void week.nameTask(props.task);
</script>
