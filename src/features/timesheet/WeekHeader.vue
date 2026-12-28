<template>
  <div class="flex flex-wrap items-start justify-between gap-2">
    <div>
      <h2 class="text-2xl font-semibold">{{ t("timesheet.title") }}</h2>
      <p class="text-sm text-muted-foreground">{{ subtitle }}</p>
    </div>
    <p v-if="wide && total !== null" class="text-right">
      <span class="block text-[22px] font-bold leading-tight">{{ formatMinutes(total) }}</span>
      <span class="text-xs text-muted-foreground">{{ totalLabel }}</span>
    </p>
  </div>

  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap items-center gap-2" :class="{ 'w-full': !wide }">
      <div
        v-if="showTeam"
        role="group"
        :aria-label="t('timesheet.title')"
        class="flex gap-1 rounded-lg bg-muted p-1"
        :class="{ 'w-full': !wide }"
      >
        <button
          v-for="item in TABS"
          :key="item.tab"
          type="button"
          class="h-8 flex-1 whitespace-nowrap rounded-md px-3 text-[13px] font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          :class="
            item.tab === tab
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          "
          :aria-pressed="item.tab === tab"
          @click="emit('tab', item.tab)"
        >
          {{ t(item.label) }}
        </button>
      </div>
      <div class="flex items-center gap-2" :class="{ 'w-full justify-between': !wide }">
        <Button
          type="button"
          variant="outline"
          class="size-10 shrink-0 p-0"
          :aria-label="t('timesheet.previousWeek')"
          @click="emit('week', addDays(monday, -7))"
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <div class="text-center" aria-live="polite">
          <span class="block text-[15px] font-semibold">{{ range }}</span>
          <span v-if="!wide && total !== null" class="block text-xs text-muted-foreground">
            {{ formatMinutes(total) }} {{ totalLabel }}
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          class="size-10 shrink-0 p-0"
          :aria-label="t('timesheet.nextWeek')"
          :disabled="isCurrent"
          @click="emit('week', addDays(monday, 7))"
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </div>
    <div class="flex flex-wrap gap-2">
      <Button
        v-if="!isCurrent"
        type="button"
        variant="outline"
        class="h-10 normal-case"
        @click="emit('week', mondayOf(today))"
      >
        {{ t("timesheet.thisWeek") }}
      </Button>
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { ChevronLeft, ChevronRight } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import { useDayText } from "@/shared/domain-ui/time";
import { addDays, formatDayRange, mondayOf } from "@/shared/lib/calendar-day";
import { formatMinutes } from "@/shared/lib/duration";
import type { TimesheetTab, WeekViewProps } from "./weekView";

/** Title, tabs and week controls. What goes in the slot sits at the end. */
const props = defineProps<
  WeekViewProps & {
    tab: TimesheetTab;
    subtitle: string;
    /** Minutes, or null until they are known. */
    total: number | null;
  }
>();
const emit = defineEmits<{ week: [day: string]; tab: [tab: TimesheetTab] }>();

const TABS: { tab: TimesheetTab; label: string }[] = [
  { tab: "mine", label: "timesheet.myWeek" },
  { tab: "team", label: "timesheet.team" },
];

const { t, locale } = useDayText();

const isCurrent = computed(() => props.monday === mondayOf(props.today));
const totalLabel = computed(() =>
  t(isCurrent.value ? "timesheet.thisWeekTotal" : "timesheet.thatWeekTotal"),
);
const range = computed(() => {
  void t("timesheet.title"); // Follow a language change.
  return formatDayRange(props.monday, addDays(props.monday, 6), locale(), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
});
</script>
