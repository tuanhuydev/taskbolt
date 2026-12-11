import { ref } from "vue";
import type { TaskStatus } from "@/shared/types/task";

/** Drag state for the kanban board; reports completed drops via `onMove`. */
export function useBoardDragDrop(
  onMove: (taskId: string, targetStatus: TaskStatus) => void,
) {
  const draggingId = ref<string | null>(null);
  const draggingFromCol = ref<TaskStatus | null>(null);
  const dragOverCol = ref<TaskStatus | null>(null);

  function handleDragStart(taskId: string, colId: TaskStatus) {
    draggingId.value = taskId;
    draggingFromCol.value = colId;
  }

  function handleDragEnd() {
    draggingId.value = null;
    draggingFromCol.value = null;
    dragOverCol.value = null;
  }

  function handleDragLeave(event: DragEvent, colId: TaskStatus) {
    const el = event.currentTarget as HTMLElement;
    if (el.contains(event.relatedTarget as Node | null)) return;
    if (dragOverCol.value === colId) dragOverCol.value = null;
  }

  function handleDrop(targetColId: TaskStatus) {
    const taskId = draggingId.value;
    const fromCol = draggingFromCol.value;
    handleDragEnd();

    if (!taskId || fromCol === targetColId) return;
    onMove(taskId, targetColId);
  }

  return {
    draggingId,
    dragOverCol,
    handleDragStart,
    handleDragEnd,
    handleDragLeave,
    handleDrop,
  };
}
