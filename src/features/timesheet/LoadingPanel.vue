<template>
  <div
    class="flex flex-col gap-4 rounded-xl border border-border bg-background p-4 dark:bg-card"
    role="status"
  >
    <span class="sr-only">{{ t("common.loading") }}</span>
    <span v-for="bone in ['w-3/5', 'w-2/5', 'w-1/2']" :key="bone" class="flex h-10 items-center">
      <span class="h-4 animate-pulse rounded-full bg-muted" :class="bone" />
    </span>
  </div>
</template>

<script setup lang="ts">
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";

const { t } = useTaskboltTranslation();
</script>
