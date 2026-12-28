<template>
  <!-- Phone and tablet navigation: a floating, icon-only dock. Below the
       drawers (z-40) so an open form covers it. Seven 48px buttons are wider
       than a phone, so they are 44px there. -->
  <nav
    class="fixed left-1/2 z-30 flex -translate-x-1/2 gap-1 min-[600px]:gap-2 rounded-3xl border border-border bg-background/80 p-2 shadow-lg backdrop-blur-xl min-[1200px]:hidden bottom-[var(--app-frame-bottom,0.75rem)]"
    :aria-label="t('sidebar.navigation')"
  >
    <button
      v-for="item in navItems"
      :key="item.name"
      type="button"
      class="flex size-11 min-[600px]:size-12 items-center justify-center rounded-2xl transition-[background-color,transform] active:scale-90"
      :class="
        item.name === currentRouteName
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground'
      "
      :aria-label="t(item.labelKey)"
      :aria-current="item.name === currentRouteName ? 'page' : undefined"
      :title="t(item.labelKey)"
      @click="emit('navigate', item.name)"
    >
      <component :is="item.icon" class="size-6" aria-hidden="true" />
    </button>
  </nav>
</template>

<script setup lang="ts">
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { useNavItems } from "./navItems";

defineProps<{
  currentRouteName?: string;
}>();

const emit = defineEmits<{
  navigate: [routeName: string];
}>();

const { t } = useTaskboltTranslation();
const navItems = useNavItems();
</script>
