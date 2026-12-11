<template>
  <TaskDetailHeader
    :task="task"
    :is-editing="isEditing"
    :is-sub-task="isSubTask"
    @start-editing="startEditing"
    @close="emits('close')"
    @create-sub-task="openCreateSubTaskModal"
    @convert-to-sub-task="convertToSubTask"
    @convert-to-task="convertToTask"
    @delete="handleDeleteTask"
  />
  <!-- Show form fields when editing -->
  <template v-if="isEditing && task">
    <TaskFormFields
      :initial-data="task"
      :members="props.members"
      :sprints="props.sprints"
      @submit="handleFormSubmit"
      @cancel="cancelEditing"
    />
  </template>

  <!-- Show task details when not editing -->
  <template v-else>
    <div
      v-if="task"
      class="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden"
    >
      <!-- Content column -->
      <div
        class="flex-1 min-w-0 md:overflow-auto px-4 py-4 space-y-6 flex flex-col"
      >
        <TaskDescriptionSection
          v-if="task.description"
          :description="task.description"
        />
        <TaskSubtasksSection
          :subtasks="subtasks"
          @update="(data) => emits('update', data)"
        />
        <TaskCommentsSection :task="task" :members="props.members" />
      </div>

      <!-- Properties rail -->
      <TaskPropertiesRail
        :task="task"
        :members="props.members"
        :sprints="props.sprints"
      />
    </div>
  </template>

  <CreateSubTaskDialog
    :open="showCreateSubTaskModal"
    :initial-data="subTaskInitialData"
    :members="props.members"
    :sprints="props.sprints"
    @submit="handleCreateSubTaskSubmit"
    @close="closeCreateSubTaskModal"
  />

  <ConvertToSubTaskDialog
    :open="showParentTaskPopup"
    :task="task"
    :tasks="tasks"
    @select="selectParentTask"
    @close="closeParentTaskPopup"
  />
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import {
  Task,
  type CreateTaskPayload,
  type UpdateTaskPayload,
} from "@/shared/types/task";
import type { ProjectMember } from "@/shared/types/member";
import type { Sprint } from "@/shared/types/sprint";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import TaskFormFields from "./TaskFormFields.vue";
import TaskDetailHeader from "./TaskDetailHeader.vue";
import TaskDescriptionSection from "./detail/TaskDescriptionSection.vue";
import TaskSubtasksSection from "./detail/TaskSubtasksSection.vue";
import TaskCommentsSection from "./detail/TaskCommentsSection.vue";
import TaskPropertiesRail from "./detail/TaskPropertiesRail.vue";
import CreateSubTaskDialog from "./detail/CreateSubTaskDialog.vue";
import ConvertToSubTaskDialog from "./detail/ConvertToSubTaskDialog.vue";

const props = withDefaults(
  defineProps<{
    task: Task | null;
    tasks: Task[];
    members?: ProjectMember[];
    sprints?: Sprint[];
  }>(),
  {
    members: () => [],
    sprints: () => [],
  },
);
const emits = defineEmits<{
  (e: "close"): void;
  (e: "update", data: UpdateTaskPayload): void;
  (e: "create", data: CreateTaskPayload): void;
  (e: "delete", taskId: string): void;
}>();

const isSubTask = computed(() => !!props.task?.parentId);

const { t } = useTaskboltTranslation();
const isEditing = ref<boolean>(false);
const showParentTaskPopup = ref(false);
const showCreateSubTaskModal = ref(false);

const subTaskInitialData = computed(() =>
  props.task ? { parentId: props.task.id } : {},
);

// Subtasks: direct children of the current task, derived from the flat task list
const subtasks = computed(() =>
  props.tasks.filter((candidate) => candidate.parentId === props.task?.id),
);

function openCreateSubTaskModal() {
  showCreateSubTaskModal.value = true;
}

function closeCreateSubTaskModal() {
  showCreateSubTaskModal.value = false;
}

function handleCreateSubTaskSubmit(data: CreateTaskPayload) {
  if (!props.task) return;

  const payload: CreateTaskPayload = {
    ...data,
    parentId: props.task.id,
  };
  emits("create", payload);
  showCreateSubTaskModal.value = false;
}

function startEditing() {
  isEditing.value = true;
}

function cancelEditing() {
  isEditing.value = false;
}

function handleFormSubmit(
  data: CreateTaskPayload | UpdateTaskPayload,
  _isEdit: boolean,
) {
  emits("update", data as UpdateTaskPayload);
  isEditing.value = false;
  emits("close");
}

const convertToTask = () => {
  if (!props.task) return;

  emits("update", {
    id: props.task.id,
    parentId: null,
  });
};

function handleDeleteTask() {
  if (!props.task) return;
  if (!window.confirm(t("taskDetail.taskDeleteConfirm"))) return;
  emits("delete", props.task.id);
}

const convertToSubTask = () => {
  if (!props.task) return;
  showParentTaskPopup.value = true;
};

const closeParentTaskPopup = () => {
  showParentTaskPopup.value = false;
};

const selectParentTask = (parentTaskId: string) => {
  if (!props.task) return;

  emits("update", {
    id: props.task.id,
    parentId: parentTaskId,
  });

  showParentTaskPopup.value = false;
  emits("close");
};
</script>
