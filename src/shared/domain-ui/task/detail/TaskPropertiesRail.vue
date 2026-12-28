<template>
  <div
    class="w-full md:w-58 flex-none border-t md:border-t-0 md:border-l bg-muted/30 md:overflow-auto px-4 py-4 space-y-5"
  >
    <span
      class="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
    >
      {{ t("taskDetail.detailsLabel") }}
    </span>

    <div class="space-y-1">
      <span class="block text-xs font-medium text-muted-foreground">{{
        t("taskForm.statusLabel")
      }}</span>
      <span class="flex items-center gap-1.5 text-sm">
        <TaskItemStatus :status="task.status" />
        {{ t(`taskStatus.${task.status}`) }}
      </span>
    </div>

    <div class="space-y-1">
      <span class="block text-xs font-medium text-muted-foreground">{{
        t("taskForm.priorityLabel")
      }}</span>
      <span class="flex items-center gap-1.5 text-sm">
        <TaskItemPriority :priority="taskPriority" />
        {{ t(`taskPriority.${taskPriority}`) }}
      </span>
    </div>

    <div v-if="task.type !== TaskType.EPIC" class="space-y-1">
      <span class="block text-xs font-medium text-muted-foreground">{{
        t("taskForm.storyPointLabel")
      }}</span>
      <span
        class="inline-flex text-xs font-medium border bg-gray-100 border-gray-300 rounded-md px-2 py-1"
        >{{ task.storyPoint ?? "—" }}</span
      >
    </div>

    <div class="space-y-1">
      <span class="block text-xs font-medium text-muted-foreground">{{
        t("taskDetail.assigneeLabel")
      }}</span>
      <div v-if="assigneeMember" class="flex items-center gap-2">
        <AvatarInitials :name="assigneeMember.userName" size="sm" />
        <span class="text-sm font-medium">{{ assigneeMember.userName }}</span>
      </div>
      <span v-else class="text-sm text-muted-foreground">{{
        t("taskDetail.unassigned")
      }}</span>
    </div>

    <div class="space-y-1">
      <span class="block text-xs font-medium text-muted-foreground">{{
        t("taskDetail.reporterLabel")
      }}</span>
      <div v-if="reporterMember" class="flex items-center gap-2">
        <AvatarInitials :name="reporterMember.userName" size="sm" />
        <span class="text-sm font-medium">{{ reporterMember.userName }}</span>
      </div>
      <span v-else class="text-sm text-muted-foreground">—</span>
    </div>

    <!-- Time belongs to a project: a personal task has none. -->
    <template v-if="task.projectId">
      <div class="h-px bg-border"></div>

      <TaskTimeSection :task="task" />
    </template>

    <div class="h-px bg-border"></div>

    <div class="space-y-1">
      <span class="block text-xs font-medium text-muted-foreground">{{
        t("taskDetail.sprintLabel")
      }}</span>
      <span class="text-sm font-medium">{{ sprintName }}</span>
    </div>

    <div class="space-y-1">
      <span class="block text-xs font-medium text-muted-foreground">{{
        t("taskForm.createdLabel")
      }}</span>
      <span class="text-xs">{{ formatDate(task.createdAt) }}</span>
    </div>

    <div class="space-y-1">
      <span class="block text-xs font-medium text-muted-foreground">{{
        t("taskDetail.updatedLabel")
      }}</span>
      <span class="text-xs">{{ formatDate(task.updatedAt) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Task, TaskType, TaskPriority } from "@/shared/types/task";
import type { ProjectMember } from "@/shared/types/member";
import type { Sprint } from "@/shared/types/sprint";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { formatDate } from "@/shared/lib/date";
import TaskItemPriority from "@/shared/components/ui/task-item/TaskItemPriority.vue";
import TaskItemStatus from "@/shared/components/ui/task-item/TaskItemStatus.vue";
import TaskTimeSection from "./TaskTimeSection.vue";
import { AvatarInitials } from "@/shared/components/ui/avatar";

const props = defineProps<{
  task: Task;
  members: ProjectMember[];
  sprints: Sprint[];
}>();

const { t } = useTaskboltTranslation();

// Computed property to get priority with default value
const taskPriority = computed(() => props.task.priority || TaskPriority.LOW);

// Assignee / reporter resolution against the project member list
const memberMap = computed(() => {
  const map = new Map<string, ProjectMember>();
  props.members.forEach((member) => map.set(member.userId, member));
  return map;
});

const assigneeMember = computed(() =>
  props.task.assigneeId ? memberMap.value.get(props.task.assigneeId) : undefined,
);
const reporterMember = computed(() =>
  props.task.createdById
    ? memberMap.value.get(props.task.createdById)
    : undefined,
);

const sprintName = computed(() => {
  const sprint = props.sprints.find((s) => s.id === props.task.sprintId);
  return sprint?.name ?? t("taskDetail.noSprint");
});
</script>
