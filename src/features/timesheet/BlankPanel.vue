<template>
  <div
    class="flex min-h-60 flex-col items-center justify-center gap-3 rounded-xl border border-border bg-background p-6 text-center dark:bg-card"
    :role="failed ? 'alert' : undefined"
  >
    <component
      :is="failed ? TriangleAlert : Clock"
      class="size-6 text-muted-foreground"
      aria-hidden="true"
    />
    <p class="text-lg font-semibold">{{ title }}</p>
    <p v-if="hint" class="text-[13px] text-muted-foreground">{{ hint }}</p>
    <slot />
  </div>
</template>

<script setup lang="ts">
import { Clock, TriangleAlert } from "lucide-vue-next";

/** Shown in place of the week when there is nothing in it, or it didn't load. */
defineProps<{ title: string; hint?: string; failed?: boolean }>();
</script>
