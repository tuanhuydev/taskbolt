<template>
  <div class="flex-1 flex flex-col gap-4 min-h-0">
    <SprintHeader
      :sprint="activeSprint"
      :is-loading="isLoading"
      :can-complete="canCompleteSprint"
      :is-completing="isCompletingSprint"
      @complete="handleCompleteSprint"
      @add-task="openCreateTask()"
    />

    <SprintProgressBar
      v-if="activeSprint && !isLoading"
      :sprint="activeSprint"
      :members="members"
      :done-points="donePoints"
      :total-points="totalPoints"
    />

    <!-- Loading -->
    <div v-if="isLoading" class="flex-1 flex items-center justify-center">
      <span class="text-sm text-muted-foreground">{{
        t("common.loading")
      }}</span>
    </div>

    <!-- No active sprint -->
    <div
      v-else-if="!activeSprint"
      class="flex-1 flex items-center justify-center"
    >
      <div class="text-center flex flex-col items-center gap-3">
        <svg
          width="40"
          height="40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="text-muted-foreground/40"
        >
          <path d="M13 2 3 14h9l-1 8 10-12h-9z" />
        </svg>
        <p class="text-muted-foreground text-sm">
          {{
            selectedProjectId
              ? t("activeSprint.noSprint")
              : t("activeSprint.selectProjectPrompt")
          }}
        </p>
      </div>
    </div>

    <!-- Kanban board -->
    <SprintBoard
      v-else
      :columns="columns"
      :members="members"
      @add-task="openCreateTask"
      @select-task="selectTask"
      @move-task="moveTask"
    />

    <!-- Task form drawer -->
    <TaskForm
      :open="showTaskForm"
      :initial-data="taskFormInitialData"
      @submit="handleTaskFormSubmit"
      @close="showTaskForm = false"
    />

    <!-- Task detail drawer -->
    <TaskDetail
      :task="selectedTask"
      :tasks="tasks"
      :members="members"
      :sprints="sprints"
      :open="shouldShowTaskDetail"
      @close="closeTaskDetail"
      @update="(data) => handleTaskFormSubmit(data, true)"
      @create="(data) => handleTaskFormSubmit(data, false)"
      @delete="handleDeleteTask"
    />
  </div>
</template>

<script setup lang="ts">
import { watch, onMounted } from "vue";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { useProjectContext } from "@/shared/composables/useProject";
import { useProjectRouteSync } from "@/shared/composables/useProjectRouteSync";
import { useProjectRole } from "@/shared/composables/useProjectRole";
import { TaskForm, TaskDetail } from "@/shared/domain-ui/task";
import { useActiveSprintData } from "./composables/useActiveSprintData";
import { useSprintBoardStats } from "./composables/useSprintBoardStats";
import { useSprintCompletion } from "./composables/useSprintCompletion";
import { useSprintTaskActions } from "./composables/useSprintTaskActions";
import SprintHeader from "./components/SprintHeader.vue";
import SprintProgressBar from "./components/SprintProgressBar.vue";
import SprintBoard from "./components/SprintBoard.vue";

const { t } = useTaskboltTranslation();
const { selectedProjectId } = useProjectContext();
useProjectRouteSync();
const { isAdmin } = useProjectRole(selectedProjectId);

const {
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
} = useActiveSprintData(selectedProjectId);

const { columns, donePoints, totalPoints } = useSprintBoardStats(tasks);

const { isCompletingSprint, canCompleteSprint, handleCompleteSprint } =
  useSprintCompletion(activeSprint, tasks, isAdmin, loadData);

const {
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
} = useSprintTaskActions({
  tasks,
  activeSprint,
  selectedProjectId,
  writes: { fetchTasks, createTask, updateTask, deleteTask },
  reload: loadData,
});

watch(selectedProjectId, () => {
  loadData();
});

onMounted(() => {
  loadData();
});
</script>
