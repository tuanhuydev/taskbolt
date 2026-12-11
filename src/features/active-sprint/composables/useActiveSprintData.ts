import { computed, ref, shallowRef, type Ref } from "vue";
import { useShellServices } from "@/shared/composables/useShellServices";
import { useProjectTasks } from "@/shared/composables/useProjectTasks";
import { getSprints, getProjectMembers } from "@/shared/services";
import { type Sprint, SprintStatus } from "@/shared/types/sprint";
import type { ProjectMember } from "@/shared/types/member";

/**
 * Loads the project's active sprint, its members and its (sprint-scoped)
 * tasks, and exposes the task write methods from `useProjectTasks`.
 */
export function useActiveSprintData(selectedProjectId: Ref<string | null>) {
  const { getApiClient } = useShellServices();

  const activeSprint = shallowRef<Sprint | null>(null);
  const members = shallowRef<ProjectMember[]>([]);
  const isLoading = ref(false);

  // Board tasks are scoped to the active sprint (resolved in loadData), not
  // the whole project — the composable clears the list rather than falling
  // back to unscoped project tasks while no active sprint has resolved yet.
  const activeSprintId = computed(() => activeSprint.value?.id ?? null);
  const {
    taskList: tasks,
    fetchTasks,
    createTask,
    updateTask,
    deleteTask,
  } = useProjectTasks(selectedProjectId, { sprintId: activeSprintId });

  const sprints = computed(() =>
    activeSprint.value ? [activeSprint.value] : [],
  );

  async function loadData() {
    const apiClient = getApiClient();
    if (!apiClient) return;
    isLoading.value = true;
    try {
      // Sprints are always project-scoped — with no project selected (the
      // "Personal Workspace" state) there is no active sprint to show, so
      // skip the fetch rather than falling back to an arbitrary sprint from
      // some other project.
      if (!selectedProjectId.value) {
        activeSprint.value = null;
        members.value = [];
        await fetchTasks();
        return;
      }

      const sprintFilter: Record<string, string> = {
        status: SprintStatus.ACTIVE,
        projectId: selectedProjectId.value,
      };

      const resolvedSprints = await getSprints(apiClient, sprintFilter);
      // Setting activeSprint here updates activeSprintId, which fetchTasks()
      // below reads to scope the board to this sprint (or clear it if none).
      activeSprint.value = resolvedSprints[0] ?? null;

      if (activeSprint.value) {
        const [, projectMembers] = await Promise.all([
          fetchTasks(),
          getProjectMembers(apiClient, selectedProjectId.value),
        ]);
        members.value = projectMembers;
      } else {
        members.value = [];
        await fetchTasks();
      }
    } catch (err) {
      console.error("Failed to load sprint data:", err);
    } finally {
      isLoading.value = false;
    }
  }

  return {
    activeSprint,
    members,
    isLoading,
    sprints,
    tasks,
    fetchTasks,
    createTask,
    updateTask,
    deleteTask,
    loadData,
  };
}
