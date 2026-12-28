<template>
  <div class="rounded-lg border bg-white p-5">
    <h3 class="text-sm font-bold text-foreground mb-4">{{ t("reports.timeByPerson") }}</h3>
    <p v-if="!people.length" class="text-sm text-muted-foreground">
      {{ t("reports.kpiTimeLoggedNone") }}
    </p>
    <ul v-else class="flex flex-col gap-3">
      <li v-for="person in people" :key="person.userId">
        <div class="mb-1.5 flex justify-between gap-2 text-sm">
          <span class="truncate" :class="{ 'text-muted-foreground': !person.name }" :title="person.name ?? undefined">
            {{ person.name ?? t("taskTime.removedUser") }}
          </span>
          <span class="shrink-0 font-semibold">{{ formatMinutes(person.minutes) }}</span>
        </div>
        <div class="h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
          <div class="h-full rounded-full bg-teal-600" :style="{ width: `${share(person.minutes)}%` }" />
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { formatMinutes } from "@/shared/lib/duration";
import type { PersonTime } from "@/shared/types/time-entry";

/** For people who manage the project; the API sends it to nobody else. */
const props = defineProps<{
  /** Most time first. */
  people: PersonTime[];
}>();

const { t } = useTaskboltTranslation();

/** Against whoever logged the most. */
const share = (minutes: number) => (minutes / props.people[0].minutes) * 100;
</script>
