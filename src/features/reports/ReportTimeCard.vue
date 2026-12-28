<template>
  <div class="rounded-lg border bg-white p-4">
    <span class="text-xs font-semibold text-muted-foreground block mb-2">
      {{ t("reports.kpiTimeLogged") }}
    </span>
    <div class="font-mono text-2xl font-bold text-foreground">
      <span v-if="time">{{ formatMinutes(time.totalMinutes) }}</span>
      <span v-else-if="failed">–</span>
      <span v-else class="block h-8 w-20 animate-pulse rounded-md bg-muted" role="status">
        <span class="sr-only">{{ t("common.loading") }}</span>
      </span>
    </div>
    <p class="text-xs text-muted-foreground mt-2.5">
      <template v-if="failed">
        {{ t("taskTime.loadFailed") }}
        <button
          type="button"
          class="rounded-sm font-semibold text-foreground hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          @click="emit('retry')"
        >
          {{ t("timesheet.tryAgain") }}
        </button>
      </template>
      <template v-else-if="time">{{ note }}</template>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useDayText } from "@/shared/domain-ui/time";
import { formatMinutes } from "@/shared/lib/duration";
import type { SprintTime } from "@/shared/types/time-entry";

const props = defineProps<{
  /** Null until it loads. */
  time: SprintTime | null;
  failed: boolean;
  /** Part of the total. The other cards leave closed tasks out. */
  closedMinutes: number;
}>();
const emit = defineEmits<{ retry: [] }>();

const { t, say } = useDayText();

const note = computed(() => {
  if (!props.time?.totalMinutes) return t("reports.kpiTimeLoggedNone");
  return props.closedMinutes
    ? say("reports.kpiTimeLoggedClosed", { time: formatMinutes(props.closedMinutes) })
    : t("reports.kpiTimeLoggedSub");
});
</script>
