<template>
  <span class="flex min-w-0 items-center gap-2 text-[13px]">
    <button
      v-if="!task.deleted"
      type="button"
      class="truncate rounded-sm text-left hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      :title="task.title"
      @click="emit('open')"
    >
      {{ task.title }}
    </button>
    <template v-else>
      <span class="truncate text-muted-foreground" :title="task.title">{{ task.title }}</span>
      <span class="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
        {{ t("timesheet.deletedTag") }}
      </span>
    </template>
  </span>
</template>

<script setup lang="ts">
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import type { TeamTaskRow } from "./useTeamWeek";

defineProps<{ task: TeamTaskRow }>();
const emit = defineEmits<{ open: [] }>();

const { t } = useTaskboltTranslation();
</script>
