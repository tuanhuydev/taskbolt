<template>
  <div class="flex items-start justify-between gap-4 flex-none">
    <div class="flex flex-col gap-1.5">
      <div class="flex items-center gap-2.5">
        <h1
          class="text-[26px] font-extrabold tracking-tight text-foreground leading-none"
        >
          {{ t("activeSprint.title") }}
        </h1>
        <span
          v-if="sprint && !isLoading"
          class="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-green-50 text-green-700 text-[11px] font-bold uppercase tracking-wide"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-green-500 flex-none"></span>
          Live
        </span>
      </div>
      <div
        v-if="sprint"
        class="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <span class="font-semibold text-foreground/80">{{ sprint.name }}</span>
        <template v-if="sprint.goal">
          <span class="text-slate-300">·</span>
          <span class="truncate max-w-xs">{{ sprint.goal }}</span>
        </template>
        <template v-if="sprintDateRange">
          <span class="w-1 h-1 rounded-full bg-slate-300 flex-none"></span>
          <span class="font-mono text-xs">{{ sprintDateRange }}</span>
        </template>
      </div>
    </div>
    <div v-if="sprint" class="flex items-center gap-2 flex-none">
      <button
        v-if="canComplete"
        :disabled="isCompleting"
        class="inline-flex items-center gap-2 h-9 px-3.5 rounded-md border border-border bg-white text-foreground text-sm font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:pointer-events-none"
        @click="emits('complete')"
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
        {{
          isCompleting
            ? t("activeSprint.completingSprint")
            : t("activeSprint.completeSprint")
        }}
      </button>
      <button
        class="inline-flex items-center gap-2 h-9 px-3.5 rounded-md bg-foreground text-background text-sm font-semibold hover:opacity-80 transition-opacity flex-none"
        @click="emits('add-task')"
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        {{ t("activeSprint.addTask") }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import type { Sprint } from "@/shared/types/sprint";

const props = defineProps<{
  sprint: Sprint | null;
  isLoading: boolean;
  canComplete: boolean;
  isCompleting: boolean;
}>();
const emits = defineEmits<{
  (e: "complete"): void;
  (e: "add-task"): void;
}>();

const { t } = useTaskboltTranslation();

const sprintDateRange = computed(() => {
  if (!props.sprint) return "";
  const fmt = (d: string) =>
    new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const { startDate: s, endDate: e } = props.sprint;
  if (s && e) return `${fmt(s)} – ${fmt(e)}`;
  if (s) return `From ${fmt(s)}`;
  return "";
});
</script>
