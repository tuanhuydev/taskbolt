<template>
  <!-- data-mfex-app: the app's CSS only applies inside it (postcss-app-scope.js). Whatever is
       rendered elsewhere, such as a popup in <body>, needs the attribute too. -->
  <div id="taskbolt" ref="rootEl" data-mfex-app="taskbolt" class="relative h-full w-full overflow-hidden">
    <TooltipProvider>
      <AppLayout :app-bar-slot="appBarSlot" />
    </TooltipProvider>
  </div>
</template>

<script setup lang="ts">
import type { Plugin } from "vue";
import { getCurrentInstance, useTemplateRef } from "vue";
import { useColorMode } from "@/shared/composables/useColorMode";
import { TooltipProvider } from "@/shared/components/ui/tooltip";
import AppLayout from "@/shared/components/layout/AppLayout.vue";
import "@/shared/styles/globals.css";
import { shellServicesPlugin } from "@/shared/plugins/shell-services";
import { createAppRouter } from "@/router";

// Absent without a shell slot (standalone), null until the element exists.
// The explicit default stops Vue from casting a missing prop to anything else.
withDefaults(defineProps<{ appBarSlot?: HTMLElement | null }>(), {
  appBarSlot: undefined,
});

// Follow the shell's light/dark mode live (see useColorMode).
const rootEl = useTemplateRef<HTMLElement>("rootEl");
useColorMode(rootEl);

const app = getCurrentInstance()!.appContext.app;

// Component-style mounting (no host router yet): install the router and shell
// services here. bootstrap.ts installs them itself, so this is skipped there.
if (!app.config.globalProperties.$router) {
  app.use(shellServicesPlugin);
  const router = createAppRouter("/dashboard/taskbolt");
  app.use(router as unknown as Plugin);
}

</script>
