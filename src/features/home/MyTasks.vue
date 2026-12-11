<template>
  <div class="bg-white border border-border rounded-xl overflow-hidden">
    <div class="px-5 py-4 border-b border-border flex items-center justify-between">
      <div class="flex flex-col gap-0.5">
        <span class="font-bold text-[14px] text-foreground">{{ t("home.myTasks") }}</span>
        <span class="text-[12px] text-muted-foreground">{{ t("home.myTasksSubtitle") }}</span>
      </div>
      <span class="inline-flex items-center justify-center min-w-5.5 h-5.5 px-1.5 rounded-full bg-slate-100 font-bold text-[11px] font-mono text-foreground">
        {{ pendingCount }}
      </span>
    </div>

    <div v-if="loading" class="flex flex-col">
      <div v-for="i in 3" :key="i" class="flex items-center gap-3 px-5 py-3.5 border-b border-border">
        <div class="w-5 h-5 rounded-md bg-slate-100 animate-pulse flex-none"></div>
        <div class="flex-1 h-4 bg-slate-100 rounded animate-pulse"></div>
      </div>
    </div>

    <div v-else-if="!tasks.length" class="flex items-center justify-center py-12 text-sm text-muted-foreground">
      {{ t("home.noTasks") }}
    </div>

    <div v-else class="flex flex-col">
      <div
        v-for="task in tasks"
        :key="task.id"
        class="flex items-center gap-3 px-5 py-3.5 border-b border-border last:border-b-0 hover:bg-slate-50 transition-colors"
      >
        <button
          class="w-5 h-5 flex-none rounded-[6px] border-2 flex items-center justify-center transition-colors cursor-pointer"
          :class="isDone(task) ? 'border-primary bg-primary' : 'border-slate-400 bg-transparent'"
          @click="toggleTask(task)"
        >
          <svg v-if="isDone(task)" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </button>

        <div class="flex-1 min-w-0 flex flex-col gap-0.5">
          <span
            class="text-[13.5px] font-semibold truncate"
            :class="isDone(task) ? 'text-muted-foreground line-through' : 'text-foreground'"
          >{{ task.title }}</span>
          <div class="flex items-center gap-2">
            <span class="text-[11px] font-mono text-muted-foreground">{{ formatTicketId(task.id) }}</span>
            <span
              class="inline-flex items-center h-4.5 px-1.5 rounded-full text-[10px] font-bold uppercase tracking-[.03em]"
              :class="typeStyle(task.type).classes"
            >{{ task.type }}</span>
          </div>
        </div>

        <div class="flex items-center gap-2.5 flex-none">
          <span class="inline-flex items-center gap-1 text-[11.5px] font-semibold" :class="priorityStyle(task.priority).fg">
            <span class="w-1.5 h-1.5 rounded-full" :class="priorityStyle(task.priority).dot"></span>
            {{ task.priority }}
          </span>
          <span class="inline-flex items-center justify-center w-5.5 h-5.5 rounded-md bg-slate-100 font-bold text-[11px] font-mono text-foreground">
            {{ task.storyPoint }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useTaskboltTranslation } from '@/shared/composables/useShellServices';
import { type Task, TaskStatus, TaskType, TaskPriority } from '@/shared/types/task';
import { taskTypeClasses, taskPriorityStyle, formatTicketId } from '@/shared/lib/task-display';

const { t } = useTaskboltTranslation();

const props = defineProps<{
  tasks: Task[];
  loading: boolean;
}>();

const emit = defineEmits<{
  toggle: [task: Task];
}>();

const pendingCount = computed(() => props.tasks.filter(t => t.status !== TaskStatus.DONE).length);

function isDone(task: Task) {
  return task.status === TaskStatus.DONE;
}

function toggleTask(task: Task) {
  emit('toggle', task);
}

function typeStyle(type: TaskType) {
  return { classes: taskTypeClasses(type) };
}

function priorityStyle(priority: TaskPriority) {
  const { dotClass, textClass } = taskPriorityStyle(priority);
  return { dot: dotClass, fg: textClass };
}
</script>
