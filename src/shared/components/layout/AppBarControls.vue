<template>
  <!-- Sized like the shell's chat search: full width on phones, 300px at most
       above that. The button sits at the far end of the slot. -->
  <div class="flex w-full min-w-0 items-center justify-between gap-3">
    <ProjectSelector class="flex-1 sm:max-w-[300px]" />
    <Button
      type="button"
      class="h-(--control-size,2rem) w-(--control-size,2rem) flex-none gap-1.5 p-0 sm:w-auto sm:px-3"
      :aria-label="t('header.newTask')"
      @click="emit('new-task')"
    >
      <Plus class="h-4 w-4" aria-hidden="true" />
      <span class="hidden sm:inline">{{ t("header.newTask") }}</span>
    </Button>
  </div>
</template>

<script setup lang="ts">
import { Plus } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import ProjectSelector from "./ProjectSelector.vue";

const emit = defineEmits<{
  "new-task": [];
}>();

const { t } = useTaskboltTranslation();
</script>
