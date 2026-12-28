<template>
  <div class="overflow-hidden rounded-xl border border-border bg-background dark:bg-card">
    <table class="w-full table-fixed border-collapse">
      <caption class="sr-only">{{ t("timesheet.title") }}</caption>
      <colgroup>
        <col />
        <col v-for="day in week.days.value" :key="day" class="w-20" />
        <col class="w-22" />
      </colgroup>
      <thead>
        <tr class="h-12 text-xs font-semibold text-muted-foreground">
          <th scope="col" class="px-4 text-left font-semibold">{{ t("timesheet.task") }}</th>
          <th v-for="day in week.days.value" :key="day" scope="col" class="text-center font-semibold">
            <span
              class="inline-block whitespace-nowrap rounded-full px-2 py-1"
              :class="{ 'bg-teal-50 text-teal-700': day === week.today.value }"
              :aria-current="day === week.today.value ? 'date' : undefined"
            >
              {{ heading(day) }}
            </span>
          </th>
          <th scope="col" class="pr-4 text-right font-semibold">{{ t("timesheet.total") }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in week.rows.value" :key="row.id" class="h-14 border-t border-border">
          <th scope="row" class="pl-4 text-left font-normal">
            <span class="flex items-center gap-2">
              <TaskLabel :task="row" class="flex-1" />
              <DropdownMenu v-if="row.state === 'active'">
                <DropdownMenuTrigger as-child>
                  <Button
                    type="button"
                    variant="ghost"
                    class="size-8 shrink-0 p-0"
                    :aria-label="week.say('timesheet.rowMenu', { task: row.title ?? '' })"
                  >
                    <Ellipsis aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" @close-auto-focus="onMenuClosed">
                  <DropdownMenuItem
                    v-if="row.mode === 'edit' && !week.isLocked.value"
                    @select="logNext = row.id"
                  >
                    {{ t("timesheet.logWithNote") }}
                  </DropdownMenuItem>
                  <DropdownMenuItem @select="emit('open-task', row)">
                    {{ t("timesheet.openTask") }}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </span>
          </th>
          <td v-for="day in week.days.value" :key="day" class="px-1">
            <TimeCell :row="row" :date="day" />
          </td>
          <td class="pr-4 text-right text-[13px] font-semibold">
            {{ formatMinutes(week.rowTotal(row.id)) }}
          </td>
        </tr>
      </tbody>
      <tfoot>
        <tr class="h-12 border-t border-border text-[13px] font-semibold">
          <th scope="row" class="px-4 text-left font-semibold">{{ t("timesheet.dayTotal") }}</th>
          <td v-for="day in week.days.value" :key="day" class="text-center" :class="tone(day)">
            {{ week.dayTotal(day) ? formatMinutes(week.dayTotal(day)) : "–" }}
          </td>
          <td class="whitespace-nowrap pr-4 text-right text-[15px] font-bold">
            {{ formatMinutes(week.weekTotal.value) }}
          </td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>

<script setup lang="ts">
import { Ellipsis } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { formatDay } from "@/shared/lib/calendar-day";
import { formatMinutes, MINUTES_PER_DAY } from "@/shared/lib/duration";
import TaskLabel from "./TaskLabel.vue";
import TimeCell from "./TimeCell.vue";
import { useMyWeek, type WeekRow } from "./useMyWeek";

const emit = defineEmits<{
  log: [taskId: string];
  "open-task": [task: WeekRow];
}>();

const { t } = useTaskboltTranslation();
const week = useMyWeek();

// The menu holds focus until it has closed, so the form waits for that.
let logNext: string | null = null;

function onMenuClosed(event: Event) {
  if (!logNext) return;
  event.preventDefault(); // Focus goes to the form, not back to the menu button.
  emit("log", logNext);
  logNext = null;
}

const heading = (day: string) =>
  `${formatDay(day, week.locale(), { weekday: "short" })} ${Number(day.slice(8))}`;

function tone(day: string): string {
  const total = week.dayTotal(day);
  if (total > MINUTES_PER_DAY) return "text-destructive";
  if (week.longDays.value.includes(day)) return "text-amber-700";
  return total ? "" : "text-muted-foreground";
}
</script>
