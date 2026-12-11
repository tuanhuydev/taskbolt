<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button
        variant="outline"
        size="sm"
        :class="cn('h-(--control-size,2rem) min-w-0 justify-between gap-2 text-sm font-normal', props.class)"
        :disabled="isLoadingProjects"
        :aria-label="`${t('sidebar.projects')}: ${selectedProjectName}`"
      >
        <span class="truncate">{{ selectedProjectName }}</span>
        <ChevronDown class="h-4 w-4 opacity-50 flex-none" />
      </Button>
    </DropdownMenuTrigger>
    <!-- Matches the shell's account menu. The fallbacks are for running
         without the shell's design tokens. -->
    <DropdownMenuContent
      class="w-(--reka-dropdown-menu-trigger-width) min-w-70 max-w-[calc(100vw-1rem)] max-h-(--reka-dropdown-menu-content-available-height) overflow-y-auto rounded-[var(--ds-radius-lg,16px)] border-[var(--ds-slate-200,#d3dae3)] bg-[var(--ds-white,#ffffff)] p-2 text-[var(--ds-slate-900,#1a2733)] shadow-[var(--ds-shadow-xl,0_24px_48px_rgba(16,24,32,0.16))]"
      align="start"
      :side-offset="8"
    >
      <DropdownMenuLabel class="px-3 py-2 text-[0.8125rem] font-normal text-[var(--ds-slate-500,#5e7085)]">
        {{ t("sidebar.projects") }}
      </DropdownMenuLabel>
      <DropdownMenuSeparator class="mx-0 my-2 bg-[var(--ds-slate-200,#d3dae3)]" />
      <DropdownMenuGroup>
        <DropdownMenuItem
          v-for="option in options"
          :key="option.id ?? 'personal'"
          role="menuitemradio"
          :aria-checked="option.id === selectedProjectId"
          class="min-h-10 gap-3 rounded-[var(--ds-radius-sm,8px)] px-3 py-2 text-[0.9375rem] focus:bg-[var(--ds-slate-100,#e8ecf1)] focus:text-[var(--ds-slate-900,#1a2733)] aria-checked:bg-[var(--ds-teal-50,#ecfcf8)] aria-checked:text-[var(--ds-teal-700,#0c6f64)] pointer-coarse:min-h-12"
          @click="setSelectedProjectId(option.id)"
        >
          <span class="min-w-0 flex-1 truncate">{{ option.name }}</span>
          <Check v-if="option.id === selectedProjectId" aria-hidden="true" />
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </DropdownMenuContent>
  </DropdownMenu>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, type HTMLAttributes } from "vue";
import { cn } from "@/shared/lib/utils";
import { Check, ChevronDown } from "lucide-vue-next";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/shared/components/ui/dropdown-menu";
import { Button } from "@/shared/components/ui/button";
import { useApiClient, useTaskboltTranslation, useToast } from "@/shared/composables/useShellServices";
import { useProjectContext } from "@/shared/composables/useProject";
import type { Project } from "@/shared/types/project";
import { getProjects } from "@/shared/services";

const props = defineProps<{
  class?: HTMLAttributes["class"];
}>();

const { t } = useTaskboltTranslation();
const { selectedProjectId, setSelectedProjectId } = useProjectContext();
const apiClient = useApiClient();
const toast = useToast();

const projects = ref<Project[]>([]);
const isLoadingProjects = ref(false);

const selectedProjectName = computed(() => {
  const project = projects.value.find((p) => p.id === selectedProjectId.value);
  return project ? project.name : t("sidebar.personalWorkspace");
});

// The personal workspace is the option with no project id.
const options = computed<{ id: string | null; name: string }[]>(() => [
  { id: null, name: t("sidebar.personalWorkspace") },
  ...projects.value,
]);

async function fetchProjects() {
  if (!apiClient) {
    return;
  }
  isLoadingProjects.value = true;
  try {
    projects.value = await getProjects(apiClient);
  } catch (error) {
    console.error("Failed to fetch projects:", error);
    toast.error(t("sidebar.projectsLoadFailed"));
  } finally {
    isLoadingProjects.value = false;
  }
}

onMounted(() => {
  fetchProjects();
});
</script>
