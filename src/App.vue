<template>
  <div id="taskbolt" ref="rootEl" class="relative h-full w-full overflow-hidden">
    <TooltipProvider>
      <AppLayout :app-bar-slot="appBarSlot" />
    </TooltipProvider>
  </div>
</template>

<script setup lang="ts">
import type { Plugin } from "vue";
import { getCurrentInstance, ref } from "vue";
import { useColorMode } from "@/shared/composables/useColorMode";
import { TooltipProvider } from "@/shared/components/ui/tooltip";
import AppLayout from "@/shared/components/layout/AppLayout.vue";
import "@/shared/styles/globals.css";
import { shellServicesPlugin } from "@/shared/plugins/shell-services";
import { createAppRouter } from "@/router";
import { createPinia } from "pinia";

// Absent without a shell slot (standalone), null until the element exists.
// The explicit default stops Vue from casting a missing prop to anything else.
withDefaults(defineProps<{ appBarSlot?: HTMLElement | null }>(), {
  appBarSlot: undefined,
});

// Follow the shell's light/dark mode live (see useColorMode).
const rootEl = ref<HTMLElement | null>(null);
useColorMode(rootEl);

const app = getCurrentInstance()!.appContext.app;
const pinia = createPinia()


if (!app.config.globalProperties.$router) {
  app.use(shellServicesPlugin);
  app.use(pinia)
  const router = createAppRouter("/dashboard/taskbolt");
  app.use(router as unknown as Plugin);

}

</script>
