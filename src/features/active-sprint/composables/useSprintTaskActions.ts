import { ref, type Ref } from "vue";
import {
  useShellServices,
  useTaskboltTranslation,
} from "@/shared/composables/useShellServices";
import { useProjectTasks } from "@/shared/composables/useProjectTasks";
import type { Sprint } from "@/shared/types/sprint";
import {
  TaskStatus,
  type Task,
  type CreateTaskPayload,
  type UpdateTaskPayload,
} from "@/shared/types/task";

type TaskWrites = Pick<
  ReturnType<typeof useProjectTasks>,
  "createTask" | "updateTask" | "deleteTask" | "fetchTasks"
>;

/** Task form + detail drawer state and the create/update/delete/move handlers. */
export function useSprintTaskActions(opts: {
  tasks: Ref<Task[]>;
  activeSprint: Ref<Sprint | null>;
  selectedProjectId: Ref<string | null>;
  writes: TaskWrites;
  reload: () => Promise<void>;
}) {
  const { tasks, activeSprint, selectedProjectId, writes, reload } = opts;
  const { t } = useTaskboltTranslation();
  const { getToastService } = useShellServices();

  const showTaskForm = ref(false);
  const taskFormInitialData = ref<Partial<Task>>({});
  const selectedTask = ref<Task | null>(null);
  const shouldShowTaskDetail = ref(false);

  function selectTask(task: Task) {
    selectedTask.value = task;
    shouldShowTaskDetail.value = true;
  }

  function closeTaskDetail() {
    shouldShowTaskDetail.value = false;
  }

  async function handleDeleteTask(taskId: string) {
    const toastService = getToastService();

    try {
      await writes.deleteTask(taskId);
      toastService?.success(t("toast.taskDeleted"));
      closeTaskDetail();
      await writes.fetchTasks();
    } catch (err) {
      console.error("Error deleting task:", err);
      toastService?.error(t("toast.taskDeleteFailed"));
    }
  }

  function openCreateTask(colId?: TaskStatus) {
    taskFormInitialData.value = {
      sprintId: activeSprint.value?.id ?? null,
      projectId: selectedProjectId.value,
      status: colId ?? TaskStatus.TODO,
    };
    showTaskForm.value = true;
  }

  async function handleTaskFormSubmit(
    data: CreateTaskPayload | UpdateTaskPayload,
    isEdit: boolean,
  ) {
    const toastService = getToastService();

    try {
      if (isEdit) {
        const { id: taskId, ...body } = data as UpdateTaskPayload;
        await writes.updateTask(taskId, body);
      } else {
        await writes.createTask({
          ...(data as CreateTaskPayload),
          projectId: selectedProjectId.value,
          sprintId: activeSprint.value?.id ?? null,
        });
      }

      toastService?.success(
        isEdit ? t("toast.taskUpdated") : t("toast.taskCreated"),
      );
      showTaskForm.value = false;
      await reload();
    } catch (err) {
      console.error("Task form submission failed:", err);
      toastService?.error(
        isEdit ? t("toast.taskUpdateFailed") : t("toast.taskCreateFailed"),
      );
    }
  }

  function setStatus(index: number, status: TaskStatus) {
    const next = tasks.value.slice();
    next[index] = { ...next[index], status };
    tasks.value = next;
  }

  /** Optimistic status change from a board drop; rolls back on failure. */
  async function moveTask(taskId: string, targetStatus: TaskStatus) {
    const toastService = getToastService();

    const taskIdx = tasks.value.findIndex((task) => task.id === taskId);
    if (taskIdx === -1) return;

    const originalStatus = tasks.value[taskIdx].status;
    // `tasks` is a shallowRef (replaced wholesale, never deep-proxied), so the
    // update swaps in a copied array with only the moved task re-created —
    // the n-1 unrelated task objects keep their identity.
    setStatus(taskIdx, targetStatus);

    try {
      await writes.updateTask(taskId, { status: targetStatus });
    } catch (err) {
      console.error("Failed to move task:", err);
      const rollbackIdx = tasks.value.findIndex((task) => task.id === taskId);
      if (rollbackIdx !== -1) {
        setStatus(rollbackIdx, originalStatus);
      }
      toastService?.error(t("toast.taskUpdateFailed"));
    }
  }

  return {
    showTaskForm,
    taskFormInitialData,
    selectedTask,
    shouldShowTaskDetail,
    selectTask,
    closeTaskDetail,
    handleDeleteTask,
    openCreateTask,
    handleTaskFormSubmit,
    moveTask,
  };
}
