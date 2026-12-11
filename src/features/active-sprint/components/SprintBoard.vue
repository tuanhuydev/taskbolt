<template>
  <div class="flex-1 min-h-0 flex gap-4 pb-4 overflow-x-auto">
    <SprintBoardColumn
      v-for="col in columns"
      :key="col.id"
      :column="col"
      :is-drag-over="dragOverCol === col.id"
      :dragging-id="draggingId"
      :assignee-name-for="assigneeNameFor"
      @dragover.prevent
      @dragenter.prevent="dragOverCol = col.id"
      @dragleave="handleDragLeave($event, col.id)"
      @drop.prevent="handleDrop(col.id)"
      @drag-start="(taskId) => handleDragStart(taskId, col.id)"
      @drag-end="handleDragEnd"
      @add-task="(status) => emits('add-task', status)"
      @select-task="(task) => emits('select-task', task)"
    />
  </div>
</template>

<script setup lang="ts">
import type { Task, TaskStatus } from "@/shared/types/task";
import type { ProjectMember } from "@/shared/types/member";
import type { BoardColumnWithTasks } from "../composables/useSprintBoardStats";
import { useBoardDragDrop } from "../composables/useBoardDragDrop";
import SprintBoardColumn from "./SprintBoardColumn.vue";

const props = defineProps<{
  columns: BoardColumnWithTasks[];
  members: ProjectMember[];
}>();
const emits = defineEmits<{
  (e: "add-task", status: TaskStatus): void;
  (e: "select-task", task: Task): void;
  (e: "move-task", taskId: string, targetStatus: TaskStatus): void;
}>();

const {
  draggingId,
  dragOverCol,
  handleDragStart,
  handleDragEnd,
  handleDragLeave,
  handleDrop,
} = useBoardDragDrop((taskId, targetStatus) =>
  emits("move-task", taskId, targetStatus),
);

function assigneeNameFor(task: Task): string {
  if (!task.assigneeId) return "";
  return (
    props.members.find((member) => member.userId === task.assigneeId)
      ?.userName ?? ""
  );
}
</script>
