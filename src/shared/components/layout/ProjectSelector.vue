<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button
        variant="outline"
        size="sm"
        class="max-w-56 min-w-0 justify-between gap-2 text-sm font-normal"
        :disabled="isLoadingProjects"
        :aria-label="`${t('sidebar.projects')}: ${selectedProjectName}`"
      >
        <span class="truncate">{{ selectedProjectName }}</span>
        <ChevronDown class="h-4 w-4 opacity-50 flex-none" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent
      class="w-56 max-h-(--reka-dropdown-menu-content-available-height) overflow-y-auto"
      align="start"
    >
      <DropdownMenuLabel>{{ t("sidebar.projects") }}</DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem @click="setSelectedProjectId(null)">
          {{ t("sidebar.personalWorkspace") }}
        </DropdownMenuItem>
        <DropdownMenuItem
          v-for="project in projects"
          :key="project.id"
          @click="setSelectedProjectId(project.id)"
        >
          {{ project.name }}
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </DropdownMenuContent>
  </DropdownMenu>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { ChevronDown } from "lucide-vue-next";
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
import { useApiClient, useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { useProjectContext } from "@/shared/composables/useProject";
import type { Project } from "@/shared/types/project";
import { getProjects } from "@/shared/services";

const { t } = useTaskboltTranslation();
const { selectedProjectId, setSelectedProjectId } = useProjectContext();
const apiClient = useApiClient();

const projects = ref<Project[]>([]);
const isLoadingProjects = ref(false);

const selectedProjectName = computed(() => {
  const project = projects.value.find((p) => p.id === selectedProjectId.value);
  return project ? project.name : t("sidebar.personalWorkspace");
});

async function fetchProjects() {
  if (!apiClient) {
    console.error("ApiClient is not available");
    return;
  }
  isLoadingProjects.value = true;
  try {
    projects.value = await getProjects(apiClient);
  } catch (error) {
    console.error("Failed to fetch projects:", error);
  } finally {
    isLoadingProjects.value = false;
  }
}

onMounted(() => {
  fetchProjects();
});
</script>
