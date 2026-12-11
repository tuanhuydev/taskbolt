<template>
  <div class="space-y-2">
    <div class="flex items-center gap-2">
      <span
        class="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
      >
        {{ t("taskDetail.subtasksLabel") }}
      </span>
      <span
        v-if="subtasks.length"
        class="text-xs font-mono text-muted-foreground"
      >
        {{ subtasksProgressLabel }}
      </span>
    </div>
    <Progress
      v-if="subtasks.length"
      :model-value="doneCount"
      :max="subtasks.length"
    />
    <div
      v-if="subtasks.length"
      class="flex flex-col border rounded-md overflow-hidden divide-y"
    >
      <div
        v-for="sub in subtasks"
        :key="sub.id"
        class="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/40"
      >
        <Checkbox
          :model-value="sub.status === TaskStatus.DONE"
          @update:model-value="() => toggleSubtask(sub)"
        />
        <RouterLink
          :to="{ name: 'task-link', params: { taskId: sub.id } }"
          target="_blank"
          class="flex-1 text-sm font-medium hover:underline"
          :class="
            sub.status === TaskStatus.DONE
              ? 'line-through text-muted-foreground'
              : 'text-foreground'
          "
        >
          {{ sub.title }}
        </RouterLink>
        <span class="text-xs font-mono text-muted-foreground">{{
          formatId(sub.id)
        }}</span>
      </div>
    </div>
    <p v-else class="text-sm text-muted-foreground">
      {{ t("taskDetail.noSubtasks") }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Task, TaskStatus, type UpdateTaskPayload } from "@/shared/types/task";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { Progress } from "@/shared/components/ui/progress";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { formatId } from "./task-detail-utils";

const props = defineProps<{
  /** Direct children of the current task. */
  subtasks: Task[];
}>();
const emits = defineEmits<{
  (e: "update", data: UpdateTaskPayload): void;
}>();

const { t } = useTaskboltTranslation();

const doneCount = computed(
  () => props.subtasks.filter((sub) => sub.status === TaskStatus.DONE).length,
);
const subtasksProgressLabel = computed(() =>
  t("taskDetail.subtasksProgress")
    .replace("{{done}}", String(doneCount.value))
    .replace("{{total}}", String(props.subtasks.length)),
);

function toggleSubtask(subtask: Task) {
  const nextStatus =
    subtask.status === TaskStatus.DONE ? TaskStatus.TODO : TaskStatus.DONE;
  emits("update", { id: subtask.id, status: nextStatus });
}
</script>
