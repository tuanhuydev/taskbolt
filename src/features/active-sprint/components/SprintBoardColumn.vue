<template>
  <div
    data-testid="kanban-column"
    class="w-72 shrink-0 flex flex-col rounded-lg border transition-colors md:w-auto md:flex-1 md:min-w-0 md:shrink"
    :class="
      isDragOver ? 'border-primary bg-primary/5' : 'border-border bg-slate-50'
    "
  >
    <!-- Column header -->
    <div class="flex-none flex items-center gap-2 px-3.5 pt-3.5 pb-2.5">
      <span class="w-2 h-2 rounded-full flex-none" :class="column.accentClass"></span>
      <span class="text-sm font-bold text-foreground tracking-tight">{{
        column.name
      }}</span>
      <span
        class="inline-flex items-center justify-center min-w-5.5 h-5 px-1.5 rounded-full text-[11px] font-bold font-mono"
        :class="column.countClass"
        >{{ column.tasks.length }}</span
      >
      <div class="flex-1"></div>
      <button
        v-if="column.id !== TaskStatus.DONE"
        class="w-6 h-6 flex items-center justify-center bg-transparent rounded-md text-slate-400 hover:bg-slate-200 hover:text-foreground transition-colors"
        @click="emits('add-task', column.id)"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>
    </div>

    <!-- Cards -->
    <div
      class="flex-1 min-h-0 overflow-y-auto px-2.5 pb-2.5 flex flex-col gap-2.5"
    >
      <SprintTaskCard
        v-for="task in column.tasks"
        :key="task.id"
        :task="task"
        :dragging="draggingId === task.id"
        :assignee-name="assigneeNameFor(task)"
        @dragstart="emits('drag-start', task.id)"
        @dragend="emits('drag-end')"
        @click="emits('select-task', task)"
      />

      <!-- Inline add-task button — Done is reached by moving a task
           through the workflow, not by creating one there directly. -->
      <button
        v-if="column.id !== TaskStatus.DONE"
        class="flex items-center gap-1.5 w-full px-2.5 py-2.5 border border-dashed border-border bg-transparent rounded-md text-slate-400 text-xs font-semibold hover:bg-white hover:text-foreground hover:border-slate-400 transition-colors"
        @click="emits('add-task', column.id)"
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        {{ t("activeSprint.addTask") }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { TaskStatus, type Task } from "@/shared/types/task";
import type { BoardColumnWithTasks } from "../composables/useSprintBoardStats";
import SprintTaskCard from "./SprintTaskCard.vue";

defineProps<{
  column: BoardColumnWithTasks;
  isDragOver: boolean;
  draggingId: string | null;
  assigneeNameFor: (task: Task) => string;
}>();
const emits = defineEmits<{
  (e: "add-task", status: TaskStatus): void;
  (e: "select-task", task: Task): void;
  (e: "drag-start", taskId: string): void;
  (e: "drag-end"): void;
}>();

const { t } = useTaskboltTranslation();
</script>
