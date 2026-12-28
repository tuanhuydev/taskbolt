import { ref, shallowRef, watch, type Ref } from "vue";
import { useApiClient } from "@/shared/composables/useShellServices";
import { getSprintTime } from "@/shared/services/time-entry.service";
import type { SprintTime } from "@/shared/types/time-entry";

/** Time on the tasks now in a sprint. The report works without it. */
export function useSprintTime(projectId: Ref<string | null>, sprintId: Ref<string | null>) {
  const apiClient = useApiClient();
  const time = shallowRef<SprintTime | null>(null);
  const failed = ref(false);

  // Only the latest request counts: the sprint can change while one is out.
  let loadSeq = 0;
  async function load() {
    const seq = ++loadSeq;
    time.value = null;
    failed.value = false;
    if (!apiClient || !projectId.value || !sprintId.value) return;
    try {
      const result = await getSprintTime(apiClient, projectId.value, sprintId.value);
      if (seq === loadSeq) time.value = result;
    } catch (error) {
      if (seq !== loadSeq) return;
      console.error("Error loading sprint time:", error);
      failed.value = true;
    }
  }
  // The sprint follows the project, so a new project alone would ask for the
  // old project's sprint.
  watch(sprintId, load, { immediate: true });

  return { time, failed, load };
}
