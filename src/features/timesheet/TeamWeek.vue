<template>
  <WeekHeader
    v-bind="view"
    tab="team"
    :subtitle="subtitle"
    :total="loading || error ? null : totals.total"
    @week="emit('week', $event)"
    @tab="emit('tab', $event)"
  />

  <LoadingPanel v-if="loading" />
  <BlankPanel
    v-else-if="error"
    failed
    :title="t('timesheet.teamFailed')"
    :hint="t('timesheet.teamFailedHint')"
  >
    <Button type="button" variant="outline" class="h-10 normal-case" @click="load">
      {{ t("timesheet.tryAgain") }}
    </Button>
  </BlankPanel>
  <BlankPanel
    v-else-if="!rows.length"
    :title="say('timesheet.emptyTeam', { project: projectName ?? '' })"
    :hint="t('timesheet.emptyTeamHint')"
  />

  <div
    v-else-if="wide"
    class="overflow-hidden rounded-xl border border-border bg-background dark:bg-card"
  >
    <table class="w-full table-fixed border-collapse text-[13px]">
      <caption class="sr-only">{{ subtitle }}</caption>
      <colgroup>
        <col />
        <col v-for="day in days" :key="day" class="w-20" />
        <col class="w-22" />
      </colgroup>
      <thead>
        <tr class="h-12 text-xs font-semibold text-muted-foreground">
          <th scope="col" class="px-4 text-left font-semibold">{{ t("timesheet.person") }}</th>
          <th v-for="day in days" :key="day" scope="col" class="text-center font-semibold">
            <span
              class="inline-block whitespace-nowrap rounded-full px-2 py-1"
              :class="{ 'bg-teal-50 text-teal-700': day === today }"
              :aria-current="day === today ? 'date' : undefined"
            >
              {{ shortDay(day) }}
            </span>
          </th>
          <th scope="col" class="pr-4 text-right font-semibold">{{ t("timesheet.total") }}</th>
        </tr>
      </thead>
      <tbody v-for="person in rows" :key="person.userId">
        <tr class="h-14 border-t border-border">
          <th scope="row" class="pl-2 pr-2 text-left font-normal">
            <button
              v-if="person.tasks.length"
              type="button"
              class="flex w-full items-center gap-2 rounded-md p-1 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              :aria-expanded="opened.has(person.userId)"
              @click="toggle(person.userId)"
            >
              <component
                :is="opened.has(person.userId) ? ChevronDown : ChevronRight"
                class="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <TeamPerson :person="person" />
            </button>
            <span v-else class="flex items-center gap-2 p-1 pl-7"><TeamPerson :person="person" /></span>
          </th>
          <td
            v-for="(minutes, index) in person.days"
            :key="days[index]"
            class="text-center font-medium"
            :class="{ 'text-muted-foreground': !minutes }"
          >
            {{ minutes ? formatMinutes(minutes) : "–" }}
          </td>
          <td class="pr-4 text-right font-semibold">{{ formatMinutes(person.total) }}</td>
        </tr>
        <template v-if="opened.has(person.userId)">
          <tr
            v-for="task in person.tasks"
            :key="task.id"
            class="h-12 border-t border-border bg-muted/40"
          >
            <th scope="row" class="pl-18 pr-2 text-left font-normal">
              <TeamTask :task="task" @open="openTask(task.id)" />
            </th>
            <td
              v-for="(minutes, index) in task.days"
              :key="days[index]"
              class="text-center"
              :class="{ 'text-muted-foreground': !minutes }"
            >
              {{ minutes ? formatMinutes(minutes) : "–" }}
            </td>
            <td class="pr-4 text-right font-medium">{{ formatMinutes(task.total) }}</td>
          </tr>
        </template>
      </tbody>
      <tfoot>
        <tr class="h-12 border-t border-border font-semibold">
          <th scope="row" class="px-4 text-left font-semibold">{{ t("timesheet.teamTotal") }}</th>
          <td
            v-for="(minutes, index) in totals.days"
            :key="days[index]"
            class="text-center"
            :class="{ 'text-muted-foreground': !minutes }"
          >
            {{ minutes ? formatMinutes(minutes) : "–" }}
          </td>
          <td class="whitespace-nowrap pr-4 text-right text-[15px] font-bold">
            {{ formatMinutes(totals.total) }}
          </td>
        </tr>
      </tfoot>
    </table>
  </div>

  <!-- Narrow screens: a card per person, opening to their days. -->
  <ul v-else class="flex flex-col gap-3">
    <li
      v-for="person in rows"
      :key="person.userId"
      class="rounded-xl border border-border bg-background dark:bg-card"
    >
      <component
        :is="person.tasks.length ? 'button' : 'div'"
        :type="person.tasks.length ? 'button' : undefined"
        class="flex min-h-16 w-full items-center gap-3 rounded-xl px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        :aria-expanded="person.tasks.length ? opened.has(person.userId) : undefined"
        @click="person.tasks.length && toggle(person.userId)"
      >
        <TeamPerson :person="person" />
        <span class="shrink-0 text-[13px] font-semibold">{{ formatMinutes(person.total) }}</span>
        <component
          :is="opened.has(person.userId) ? ChevronDown : ChevronRight"
          v-if="person.tasks.length"
          class="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </component>
      <div v-if="opened.has(person.userId)" class="border-t border-border px-3 pb-3">
        <template v-for="(day, index) in days" :key="day">
          <div v-if="person.days[index]" class="pt-3 text-[13px]">
            <div class="flex justify-between gap-2 font-semibold">
              <span>{{ dayName(day) }}</span>
              <span>{{ formatMinutes(person.days[index]) }}</span>
            </div>
            <div
              v-for="task in person.tasks.filter((item) => item.days[index])"
              :key="task.id"
              class="flex items-center justify-between gap-3 pt-1.5"
            >
              <TeamTask :task="task" class="flex-1" @open="openTask(task.id)" />
              <span class="shrink-0 text-muted-foreground">{{ formatMinutes(task.days[index]) }}</span>
            </div>
          </div>
        </template>
      </div>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed, reactive, toRef, watch } from "vue";
import { useRouter } from "vue-router";
import { ChevronDown, ChevronRight } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import { useDayText } from "@/shared/domain-ui/time";
import { formatMinutes } from "@/shared/lib/duration";
import BlankPanel from "./BlankPanel.vue";
import LoadingPanel from "./LoadingPanel.vue";
import TeamPerson from "./TeamPerson.vue";
import TeamTask from "./TeamTask.vue";
import WeekHeader from "./WeekHeader.vue";
import { useTeamWeek } from "./useTeamWeek";
import type { TimesheetTab, WeekViewProps } from "./weekView";

/** Everyone's time on the selected project. Read only: people change their own. */
const props = defineProps<WeekViewProps & { projectId: string }>();
const emit = defineEmits<{ week: [day: string]; tab: [tab: TimesheetTab] }>();

const { t, say, dayName, shortDay } = useDayText();
const router = useRouter();

const view = computed<WeekViewProps>(() => {
  const { monday, today, wide, showTeam } = props;
  return { monday, today, wide, showTeam };
});

const { days, rows, totals, projectName, loading, error, load } = useTeamWeek(
  toRef(props, "projectId"),
  toRef(props, "monday"),
);

const subtitle = computed(() =>
  projectName.value
    ? say("timesheet.teamSubtitle", { project: projectName.value })
    : t("timesheet.teamSubtitlePlain"),
);

/** Stays open from week to week, so one person is easy to follow. */
const opened = reactive(new Set<string>());
watch(
  () => props.projectId,
  () => opened.clear(),
);

function toggle(userId: string) {
  if (!opened.delete(userId)) opened.add(userId);
}

function openTask(taskId: string) {
  void router.push({ name: "task-detail", params: { projectId: props.projectId, taskId } });
}
</script>
