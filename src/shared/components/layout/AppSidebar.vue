<template>
  <!-- Desktop only; below 1200px AppDock takes over. The collapse toggle is
       in the appbar slot (AppBarControls). -->
  <aside
    class="hidden min-[1200px]:flex flex-none flex-col bg-background border border-border rounded-xl mb-[var(--app-frame-bottom,0px)] transition-[width] duration-300"
    :class="collapsed ? 'w-16' : 'w-56'"
  >
    <nav class="flex-1 px-2 py-2 flex flex-col gap-1 overflow-y-auto">
      <a
        v-for="item in navItems"
        :key="item.name"
        class="flex items-center gap-2 px-3 py-2 text-sm rounded-sm transition-colors hover:bg-accent hover:text-accent-foreground cursor-pointer"
        :class="[
          item.name === currentRouteName
            ? 'bg-primary text-primary-foreground font-medium'
            : 'text-muted-foreground',
          collapsed ? 'w-8 h-8 mx-auto justify-center px-0 py-0' : '',
        ]"
        :title="t(item.labelKey)"
        @click.prevent="emit('navigate', item.name)"
      >
        <component :is="item.icon" class="h-4 w-4 shrink-0" />
        <span v-if="!collapsed">{{ t(item.labelKey) }}</span>
      </a>
    </nav>
  </aside>
</template>

<script setup lang="ts">
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { useNavItems } from "./navItems";

defineProps<{
  currentRouteName?: string;
  collapsed?: boolean;
}>();

const emit = defineEmits<{
  navigate: [routeName: string];
}>();

const { t } = useTaskboltTranslation();
const navItems = useNavItems();
</script>
