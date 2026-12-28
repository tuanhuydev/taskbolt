<template>
  <span
    v-if="!editable"
    class="flex h-10 items-center justify-center gap-1 text-[13px] text-muted-foreground"
    :title="entry?.note ?? undefined"
  >
    {{ entry ? formatMinutes(entry.minutes) : future ? "" : "–" }}
    <NoteDot v-if="entry?.note" />
  </span>
  <span v-else class="relative block">
    <input
      v-model="draft"
      type="text"
      inputmode="text"
      autocomplete="off"
      placeholder="–"
      :aria-label="label"
      :aria-invalid="!!cell?.problem"
      :aria-describedby="cell?.problem ? 'timesheet-problems' : undefined"
      :title="entry?.note ?? undefined"
      class="h-10 w-full rounded-md border border-transparent! bg-transparent px-1 text-center text-[13px] font-medium placeholder:font-normal placeholder:text-muted-foreground hover:border-input! focus:bg-background focus:outline-none focus:ring-1"
      :class="[
        cell?.problem && cell.problem.kind !== 'failed'
          ? 'border-destructive! bg-red-50 text-destructive focus:ring-destructive'
          : 'focus:border-ring! focus:ring-ring',
        cell?.status === 'saving' && 'text-muted-foreground',
      ]"
      @focus="($event.target as HTMLInputElement).select()"
      @blur="commit"
      @keydown.enter.prevent="submit"
      @keydown.esc.prevent.stop="cancel"
    />
    <!-- Never over the number: the cell is centred and these sit at its edge. -->
    <span class="pointer-events-none absolute inset-y-0 right-0.5 flex items-center">
      <Check v-if="cell?.status === 'saved'" class="size-3 text-teal-700" aria-hidden="true" />
      <TriangleAlert
        v-else-if="cell?.problem?.kind === 'failed'"
        class="size-3 text-destructive"
        aria-hidden="true"
      />
      <NoteDot v-else-if="entry?.note" />
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Check, TriangleAlert } from "lucide-vue-next";
import { formatMinutes } from "@/shared/lib/duration";
import NoteDot from "./NoteDot.vue";
import { useMyWeek, type WeekRow } from "./useMyWeek";

const props = defineProps<{
  row: WeekRow;
  date: string;
}>();

const week = useMyWeek();

const entry = computed(() => week.entryOf(props.row.id, props.date));
const cell = computed(() => week.cellOf(props.row.id, props.date));
const future = computed(() => props.date > week.today.value);
const editable = computed(
  () =>
    !future.value &&
    !week.isLocked.value &&
    (props.row.mode === "edit" || !!entry.value || !!cell.value?.problem),
);

const label = computed(() => {
  const parts = [props.row.title ?? week.say("timesheet.unavailableTitle", {}), week.dayName(props.date)];
  if (entry.value?.note) parts.push(week.say("timesheet.hasNote", {}));
  return parts.join(", ");
});

/** What the cell holds when nobody is typing. */
const settled = computed(
  () => cell.value?.text ?? (entry.value ? formatMinutes(entry.value.minutes) : ""),
);
const draft = ref(settled.value);
watch(settled, (value) => {
  draft.value = value;
});

function commit() {
  if (draft.value.trim() === settled.value) {
    draft.value = settled.value;
    return;
  }
  void week.commitCell(props.row.id, props.date, draft.value);
}

/** Enter also tries again after a failed save. */
function submit(event: KeyboardEvent) {
  if (cell.value?.problem?.kind === "failed") {
    void week.commitCell(props.row.id, props.date, draft.value);
  } else {
    commit();
  }
  (event.target as HTMLInputElement).select();
}

function cancel() {
  week.resetCell(props.row.id, props.date);
  draft.value = settled.value;
}
</script>
