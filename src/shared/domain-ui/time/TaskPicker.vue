<template>
  <div class="flex min-h-0 flex-col gap-2">
    <Input
      id="task-search"
      v-model="query"
      data-autofocus
      type="search"
      class="h-10 shrink-0"
      :placeholder="t('timesheet.searchTask')"
      :aria-label="t('timesheet.searchTask')"
    />
    <div class="max-h-80 min-h-24 overflow-auto" aria-live="polite">
      <p v-if="loading" class="px-3 py-4 text-sm text-muted-foreground">{{ t("common.loading") }}</p>
      <div v-else-if="failed" class="flex items-center justify-between gap-2 px-3 py-4 text-sm">
        <span class="text-destructive">{{ t("timesheet.tasksFailed") }}</span>
        <Button type="button" variant="outline" size="sm" @click="load">{{ t("timesheet.tryAgain") }}</Button>
      </div>
      <template v-else>
        <div v-for="group in groups" :key="group.label">
          <p class="px-3 pb-1 pt-2 text-xs font-semibold text-muted-foreground">{{ group.label }}</p>
          <button
            v-for="task in group.tasks"
            :key="task.id"
            type="button"
            class="block w-full rounded-md px-3 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
            @click="emit('pick', task)"
          >
            <TaskLabel :task="task" />
          </button>
        </div>
        <p v-if="!matches.length" class="px-3 py-4 text-sm text-muted-foreground">
          {{ query.trim() ? week.say("timesheet.noTaskMatch", { query: query.trim() }) : t("timesheet.noTasks") }}
        </p>
        <p v-else-if="matches.length > SHOWN" class="px-3 py-2 text-xs text-muted-foreground">
          {{ t("timesheet.moreTasks") }}
        </p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { useProjectContext } from "@/shared/composables/useProject";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { formatTicketId } from "@/shared/lib/task-display";
import type { LoggedTask } from "@/shared/types/time-entry";
import TaskLabel from "./TaskLabel.vue";
import { useMyWeek } from "./useMyWeek";

const SHOWN = 50;

const emit = defineEmits<{ pick: [task: LoggedTask] }>();

const { t } = useTaskboltTranslation();
const { selectedProjectId } = useProjectContext();
const week = useMyWeek();

const query = ref("");
const tasks = ref<LoggedTask[]>([]);
const loading = ref(true);
const failed = ref(false);

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    tasks.value = await week.loadPickerTasks();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}
onMounted(() => {
  // For when it replaces the form in a dialog that is already open.
  document.getElementById("task-search")?.focus();
  void load();
});

const isSelected = (task: LoggedTask) => task.projectId === selectedProjectId.value;

// The API has no text search, so this looks through what was loaded.
const matches = computed(() => {
  const text = query.value.trim().toLowerCase();
  const found = text
    ? tasks.value.filter((task) =>
        [task.title ?? "", task.id, formatTicketId(task.id)].some((value) =>
          value.toLowerCase().includes(text),
        ),
      )
    : tasks.value;
  return [...found].sort((a, b) => Number(isSelected(b)) - Number(isSelected(a)));
});

const groups = computed(() => {
  const shown = matches.value.slice(0, SHOWN);
  const here = shown.filter(isSelected);
  const label = selectedProjectId.value
    ? (here[0]?.projectName ?? t("timesheet.unnamedProject"))
    : t("sidebar.personalWorkspace");
  return [
    { label, tasks: here },
    { label: t("timesheet.otherProjects"), tasks: shown.filter((task) => !isSelected(task)) },
  ].filter((group) => group.tasks.length);
});
</script>
