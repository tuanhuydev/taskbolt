<template>
  <Dialog :open="open" @update:open="emits('close')">
    <DialogContent class="max-w-xl p-0 overflow-auto h-130">
      <DialogHeader class="px-4 py-3 border-b">
        <DialogTitle class="text-sm">Create sub-task</DialogTitle>
      </DialogHeader>
      <TaskFormFields
        :initial-data="initialData"
        :members="members"
        :sprints="sprints"
        @submit="(data) => emits('submit', data as CreateTaskPayload)"
        @cancel="emits('close')"
      />
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import type { CreateTaskPayload, Task } from "@/shared/types/task";
import type { ProjectMember } from "@/shared/types/member";
import type { Sprint } from "@/shared/types/sprint";
import TaskFormFields from "../TaskFormFields.vue";

defineProps<{
  open: boolean;
  initialData: Partial<Task>;
  members: ProjectMember[];
  sprints: Sprint[];
}>();
const emits = defineEmits<{
  (e: "submit", data: CreateTaskPayload): void;
  (e: "close"): void;
}>();
</script>
