<template>
  <Dialog class="w-150" :open="open" @update:open="emits('close')">
    <DialogContent class="max-w-xl p-0 shrink">
      <DialogHeader class="px-4 py-3 border-b">
        <DialogTitle class="text-sm">Convert to sub-task</DialogTitle>
      </DialogHeader>

      <div class="p-4 space-y-3">
        <Input
          v-model="query"
          type="text"
          placeholder="Search parent task by title or id"
        />

        <div class="max-h-72 overflow-auto border rounded-md">
          <button
            v-for="parent in filteredParentTasks"
            :key="parent.id"
            type="button"
            class="w-full text-left px-3 py-2 hover:bg-muted border-b last:border-b-0"
            @click="emits('select', parent.id)"
          >
            <p class="text-sm font-medium truncate">{{ parent.title }}</p>
            <p class="text-xs text-muted-foreground">
              {{ formatId(parent.id) }}
            </p>
          </button>
          <p
            v-if="filteredParentTasks.length === 0"
            class="px-3 py-4 text-sm text-muted-foreground"
          >
            No parent task found.
          </p>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import type { Task } from "@/shared/types/task";
import { filterParentCandidates, formatId } from "./task-detail-utils";

const props = defineProps<{
  open: boolean;
  /** The task being converted. */
  task: Task | null;
  tasks: Task[];
}>();
const emits = defineEmits<{
  (e: "select", parentTaskId: string): void;
  (e: "close"): void;
}>();

const query = ref("");

// Each time the picker opens it starts from an empty search.
watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) query.value = "";
  },
);

const filteredParentTasks = computed(() =>
  filterParentCandidates(props.tasks, props.task?.id, query.value),
);
</script>
