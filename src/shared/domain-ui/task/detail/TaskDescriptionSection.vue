<template>
  <div class="space-y-2 flex-1">
    <span
      class="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
    >
      {{ t("taskForm.descriptionLabel") }}
    </span>
    <OdxContent
      inherit
      class="max-w-none text-foreground bg-muted/20 rounded-lg py-3 text-sm"
      :html="renderMarkdown(description)"
    />
  </div>
</template>

<script setup lang="ts">
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import { renderMarkdown } from "@/shared/lib/markdown";
import { OdxContent } from "@/shared/components/odx-content";

defineProps<{ description: string }>();

const { t } = useTaskboltTranslation();
</script>
