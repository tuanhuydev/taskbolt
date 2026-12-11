import { computed, ref, type Ref } from "vue";
import {
  useShellServices,
  useTaskboltTranslation,
} from "@/shared/composables/useShellServices";
import { updateSprint } from "@/shared/services";
import { type Sprint, SprintStatus } from "@/shared/types/sprint";
import { TaskStatus, type Task } from "@/shared/types/task";

export function useSprintCompletion(
  activeSprint: Ref<Sprint | null>,
  tasks: Ref<Task[]>,
  isAdmin: Ref<boolean>,
  reload: () => Promise<void>,
) {
  const { t } = useTaskboltTranslation();
  const { getApiClient, getToastService } = useShellServices();
  const isCompletingSprint = ref(false);

  // Manual-complete eligibility (backend auto-complete-on-endDate is tracked
  // separately as tech debt — see TASKBOLT tracker). Mirrors, doesn't replace,
  // the backend's own admin-only check on PATCH /sprints/:id.
  const isPastEndDate = computed(() => {
    if (!activeSprint.value?.endDate) return false;
    return new Date(activeSprint.value.endDate).getTime() <= Date.now();
  });

  // "All tasks done" means nothing left actively in progress — CLOSED
  // (obsoleted) tasks don't block completion, matching how they're already
  // excluded from the points total.
  const allTasksDone = computed(() => {
    if (tasks.value.length === 0) return false;
    return tasks.value.every(
      (task) =>
        task.status === TaskStatus.DONE || task.status === TaskStatus.CLOSED,
    );
  });

  const canCompleteSprint = computed(
    () =>
      isAdmin.value &&
      !!activeSprint.value &&
      (isPastEndDate.value || allTasksDone.value),
  );

  async function handleCompleteSprint() {
    if (!activeSprint.value) return;
    if (!window.confirm(t("activeSprint.completeSprintConfirm"))) return;

    const apiClient = getApiClient();
    const toastService = getToastService();

    if (!apiClient) {
      toastService?.error(t("toast.apiClientUnavailable"));
      return;
    }

    isCompletingSprint.value = true;
    try {
      await updateSprint(apiClient, activeSprint.value.id, {
        status: SprintStatus.COMPLETED,
      });
      toastService?.success(t("toast.sprintCompleted"));
      await reload();
    } catch (err) {
      console.error("Failed to complete sprint:", err);
      toastService?.error(t("toast.sprintCompleteFailed"));
    } finally {
      isCompletingSprint.value = false;
    }
  }

  return { isCompletingSprint, canCompleteSprint, handleCompleteSprint };
}
