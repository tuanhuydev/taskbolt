<template>
  <span class="block min-w-0">
    <span class="flex min-w-0 items-center gap-2">
      <span
        class="truncate text-[13px] font-semibold"
        :class="{ 'text-muted-foreground': task.state !== 'active' }"
        :title="task.title ?? undefined"
      >
        {{ task.title ?? t("timesheet.unavailableTitle") }}
      </span>
      <span
        v-if="task.state !== 'active'"
        class="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground"
      >
        {{ t(task.state === "deleted" ? "timesheet.deletedTag" : "timesheet.unavailableTag") }}
      </span>
    </span>
    <span class="block truncate text-xs text-muted-foreground">
      <template v-if="task.state === 'unavailable'">{{ t("timesheet.unavailableHint") }}</template>
      <template v-else>{{ prefix ?? formatTicketId(task.id) }} · {{ projectName }}</template>
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { formatTicketId } from "@/shared/lib/task-display";
import type { LoggedTask } from "@/shared/types/time-entry";

const props = defineProps<{
  task: LoggedTask;
  /** Shown in place of the ticket ID. */
  prefix?: string;
}>();

const { t } = useTaskboltTranslation();

const projectName = computed(() =>
  props.task.projectId
    ? (props.task.projectName ?? t("timesheet.unnamedProject"))
    : t("sidebar.personalWorkspace"),
);
</script>
