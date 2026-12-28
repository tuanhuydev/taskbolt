<template>
  <div class="flex flex-col gap-3">
    <div class="grid grid-cols-7 gap-1" role="group" :aria-label="t('timesheet.days')">
      <button
        v-for="day in week.days.value"
        :key="day"
        type="button"
        class="flex h-16 min-w-0 flex-col items-center justify-center rounded-xl border text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        :class="
          day === selected
            ? 'border-primary! bg-primary text-primary-foreground'
            : 'border-border bg-background text-muted-foreground dark:bg-card'
        "
        :aria-pressed="day === selected"
        :aria-label="`${week.dayName(day)}, ${formatMinutes(week.dayTotal(day))}`"
        @click="emit('select', day)"
      >
        <span class="font-medium">{{ formatDay(day, week.locale(), { weekday: "short" }) }}</span>
        <span
          class="text-[13px] font-semibold"
          :class="{ 'text-foreground': day !== selected && day <= week.today.value }"
        >
          {{ Number(day.slice(8)) }}
        </span>
        <span>{{ hours(day) }}</span>
      </button>
    </div>

    <div class="flex items-baseline justify-between gap-2">
      <h3 class="text-[15px] font-semibold">
        {{
          selected === week.today.value
            ? week.say("timesheet.todayHeading", { day: week.dayName(selected) })
            : week.dayName(selected)
        }}
      </h3>
      <span class="text-[15px] font-bold" :class="{ 'text-amber-700': isLong }">
        {{ formatMinutes(week.dayTotal(selected)) }}
      </span>
    </div>

    <component
      :is="canOpen(row) ? 'button' : 'div'"
      v-for="row in rows"
      :key="row.id"
      :type="canOpen(row) ? 'button' : undefined"
      class="flex min-h-16 w-full items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-card"
      @click="canOpen(row) && emit('log', row.id)"
    >
      <TaskLabel
        :task="row"
        class="flex-1"
        :prefix="
          !minutes(row) && row.inProgress ? t('taskStatus.IN_PROGRESS') : undefined
        "
      />
      <span
        class="flex shrink-0 items-center gap-1 text-[13px] font-semibold"
        :class="{ 'text-teal-700': !minutes(row) }"
      >
        <NoteDot v-if="week.entryOf(row.id, selected)?.note" />
        {{ minutes(row) ? formatMinutes(minutes(row)) : t("timesheet.add") }}
      </span>
    </component>

    <div
      v-if="!rows.length"
      class="flex h-40 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-background dark:bg-card"
    >
      <Clock class="size-6 text-muted-foreground" aria-hidden="true" />
      <p class="text-[15px] font-semibold">
        {{ week.say("timesheet.emptyDay", { day: week.dayName(selected) }) }}
      </p>
    </div>

    <Button v-if="open" type="button" class="h-12 w-full normal-case" @click="emit('log', null)">
      {{ t("timesheet.logTime") }}
    </Button>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Clock } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { formatDay } from "@/shared/lib/calendar-day";
import { formatMinutes } from "@/shared/lib/duration";
import NoteDot from "./NoteDot.vue";
import TaskLabel from "./TaskLabel.vue";
import { useMyWeek, type WeekRow } from "./useMyWeek";

/** The week on narrow screens: pick a day, then a task. */
const props = defineProps<{ selected: string }>();
const emit = defineEmits<{
  select: [day: string];
  log: [taskId: string | null];
}>();

const { t } = useTaskboltTranslation();
const week = useMyWeek();

const open = computed(() => !week.isLocked.value && props.selected <= week.today.value);
const isLong = computed(() => week.longDays.value.includes(props.selected));
const minutes = (row: WeekRow) => week.minutesOf(row.id, props.selected);
const rows = computed(() =>
  week.rows.value
    .filter((row) => minutes(row) || (open.value && row.mode === "edit"))
    .sort((a, b) => Number(!minutes(a)) - Number(!minutes(b))),
);
const canOpen = (row: WeekRow) => open.value && (row.mode === "edit" || !!minutes(row));

/** Hours only: there is no room for minutes. */
function hours(day: string): string {
  const total = week.dayTotal(day);
  if (!total) return "–";
  const value = (total / 60).toLocaleString(week.locale(), { maximumFractionDigits: 1 });
  return `${value}h`;
}
</script>
