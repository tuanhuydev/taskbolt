<template>
  <!-- Sized like the shell's chat search: full width on phones, 300px at most
       above that. The button sits at the far end of the slot. -->
  <div data-mfex-app="taskbolt" class="flex w-full min-w-0 items-center justify-between gap-3">
    <div class="flex min-w-0 flex-1 items-center gap-2">
      <!-- The platform's sidebar toggle: this icon, first in the slot. Only
           shown where the sidebar is. -->
      <Button
        type="button"
        variant="ghost"
        class="hidden h-(--control-size,2rem) w-(--control-size,2rem) flex-none p-0 text-[var(--ds-slate-500,#5e7085)] min-[1200px]:inline-flex"
        :aria-label="sidebarLabel"
        :aria-expanded="!sidebarCollapsed"
        :title="sidebarLabel"
        @click="emit('toggle-sidebar')"
      >
        <PanelLeft class="h-4 w-4" aria-hidden="true" />
      </Button>
      <ProjectSelector class="flex-1 sm:max-w-[300px]" />
    </div>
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
import { computed } from "vue";
import { PanelLeft, Plus } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import ProjectSelector from "./ProjectSelector.vue";

const props = defineProps<{
  sidebarCollapsed?: boolean;
}>();

const emit = defineEmits<{
  "new-task": [];
  "toggle-sidebar": [];
}>();

const { t } = useTaskboltTranslation();

const sidebarLabel = computed(() =>
  t(props.sidebarCollapsed ? "sidebar.expand" : "sidebar.collapse"),
);
</script>
