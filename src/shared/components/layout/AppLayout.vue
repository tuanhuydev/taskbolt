<template>
  <!-- Outer spacing belongs to the shell's app frame; fill it, add none.
       Only the bottom space (--app-frame-bottom) is applied here. -->
  <div class="flex h-full w-full overflow-hidden min-h-0 min-[1200px]:gap-2">
    <AppSidebar
      :current-route-name="currentRouteName"
      :collapsed="sidebarCollapsed"
      @navigate="handleNavigate"
    />

    <div class="flex-1 flex flex-col min-w-0 min-h-0">
      <!-- The sidebar toggle, project selector and New task button live in the shell's appbar slot. `undefined`
           means there is no shell slot, so it stays here; `null` means the
           slot element isn't ready yet. -->
      <header
        v-if="appBarSlot === undefined"
        class="flex-none h-12 px-4 flex items-center border-b border-border bg-background"
      >
        <AppBarControls
          :sidebar-collapsed="sidebarCollapsed"
          @toggle-sidebar="sidebarCollapsed = !sidebarCollapsed"
          @new-task="handleNewTask"
        />
      </header>
      <Teleport v-else-if="appBarSlot" :to="appBarSlot">
        <AppBarControls
          :sidebar-collapsed="sidebarCollapsed"
          @toggle-sidebar="sidebarCollapsed = !sidebarCollapsed"
          @new-task="handleNewTask"
        />
      </Teleport>

      <main class="flex-1 flex flex-col min-h-0 overflow-hidden">
        <!-- Below 1200px the bottom padding also clears the dock. -->
        <div
          class="flex flex-col flex-1 min-h-0 overflow-auto pb-[calc(var(--app-frame-bottom,0.75rem)+4.5rem)] min-[1200px]:pb-[var(--app-frame-bottom,0px)]"
        >
          <router-view />
        </div>
      </main>
    </div>

    <AppDock
      :current-route-name="currentRouteName"
      @navigate="handleNavigate"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import AppSidebar from "./AppSidebar.vue";
import AppDock from "./AppDock.vue";
import AppBarControls from "./AppBarControls.vue";
import { provideProjectContext } from "@/shared/composables/useProject";
import { useApiClient } from "@/shared/composables/useShellServices";
import { APP_AUTH_URL } from "@/shared/lib/constants";
import { useUserStore } from "@/configs/store";

defineProps<{
  /** Appbar element the shell lends the mounted app. */
  appBarSlot?: HTMLElement | null;
}>();

const route = useRoute();
const router = useRouter();
const apiClient = useApiClient();
const userStore = useUserStore();

const { selectedProjectId } = provideProjectContext();
const sidebarCollapsed = ref(false);

// The wiki's nested routes (wiki-page, wiki-page-edit) all highlight "wiki".
const currentRouteName = computed(() => {
  const name = (route?.name as string) ?? undefined;
  return name?.startsWith("wiki") ? "wiki" : name;
});

// Configure has its own :projectId semantics (see ConfigureHomePage) and
// isn't part of the shared project-scoped URL prefix, so it's excluded here.
const PROJECT_SCOPED_ROUTES = new Set(["home", "active-sprint", "backlogs", "reports", "wiki"]);

function handleNavigate(routeName: string): void {
  const params = PROJECT_SCOPED_ROUTES.has(routeName)
    ? { projectId: selectedProjectId.value ?? undefined }
    : undefined;
  router.push({ name: routeName, params });
}

// Backlogs owns task creation; `new` asks it to open the form.
function handleNewTask(): void {
  router.push({
    name: "backlogs",
    params: { projectId: selectedProjectId.value ?? undefined },
    query: { new: "1" },
  });
}

const getUserDetails = async () => {
  try {
    if (!apiClient) {
      console.error("API client is not available");
      return;
    }
    const response = await apiClient.request(`${APP_AUTH_URL}/users/detail`, {
      method: "GET",
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch user details: ${response.statusText}`);
    }
    const data = await response.json();
    userStore.setUser(data);
  } catch (error) {
    console.error("Failed to fetch user details:", error);
  }
};

onMounted(() => {
  getUserDetails();
});
</script>
