<template>
  <div
    draggable="true"
    class="bg-white border border-border rounded-md px-3.5 py-3.5 flex flex-col gap-2.5 cursor-grab hover:-translate-y-0.5 active:cursor-grabbing transition-all select-none"
    :class="[
      dragging ? 'opacity-40' : '',
      task.status === TaskStatus.CLOSED ? 'opacity-60' : '',
    ]"
  >
    <!-- Ticket + Tag -->
    <div class="flex items-center justify-between gap-2">
      <span class="text-[11px] font-mono text-slate-400 tracking-wide">{{
        formatTicketId(task.id)
      }}</span>
      <div class="flex items-center gap-1.5">
        <span
          v-if="task.status === TaskStatus.CLOSED"
          class="inline-flex items-center h-5 px-2 rounded-full text-[10.5px] font-bold uppercase tracking-wide bg-red-50 text-red-700"
          >{{ t("taskStatus.CLOSED") }}</span
        >
        <span
          class="inline-flex items-center h-5 px-2 rounded-full text-[10.5px] font-bold uppercase tracking-wide"
          :class="taskTypeClasses(task.type)"
          >{{ t(`taskType.${task.type}`) }}</span
        >
      </div>
    </div>
    <!-- Title -->
    <div class="text-[13.5px] font-semibold leading-snug text-foreground">
      {{ task.title }}
    </div>
    <!-- Meta row -->
    <div class="flex items-center gap-2 mt-0.5">
      <span
        class="inline-flex items-center gap-1.5 text-[11px] font-semibold"
        :class="priority.textClass"
      >
        <span
          class="w-1.5 h-1.5 rounded-full flex-none"
          :class="priority.dotClass"
        ></span>
        {{ t(`taskPriority.${task.priority}`) }}
      </span>
      <span
        v-if="task.storyPoint"
        class="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-md bg-slate-100 text-foreground text-[11px] font-bold font-mono"
        >{{ task.storyPoint }}</span
      >
      <div class="flex-1"></div>
      <div
        v-if="task.assigneeId"
        :title="assigneeName"
        class="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-bold flex-none"
        :class="colorForKey(task.assigneeId)"
      >
        {{ assigneeInitials }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { TaskStatus, type Task } from "@/shared/types/task";
import { getInitials, colorForKey } from "@/shared/lib/avatar";
import {
  taskTypeClasses,
  taskPriorityStyle,
  formatTicketId,
} from "@/shared/lib/task-display";

// Style (colors) come from the shared task-display module so Active Sprint
// and My Tasks can't drift apart on what "high priority" or "bug" look like;
// labels stay local since they need this component's own t().
const props = defineProps<{
  task: Task;
  dragging: boolean;
  /** Display name of the assignee ("" when unknown). */
  assigneeName: string;
}>();

const { t } = useTaskboltTranslation();

const priority = computed(() => taskPriorityStyle(props.task.priority));

const assigneeInitials = computed(() =>
  props.assigneeName
    ? getInitials(props.assigneeName)
    : (props.task.assigneeId ?? "").slice(0, 2).toUpperCase(),
);
</script>
