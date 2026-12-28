<template>
  <p v-if="rendered.error" class="text-sm text-destructive">{{ t("wiki.renderFailed") }}</p>
  <!-- Pages written in the block editor read the way they were written. -->
  <OdxContent v-else ref="odx" class="wiki-content" :html="rendered.html" :class="{ 'odx-editor-look': format === 'odx' }" />
</template>

<script setup lang="ts">
import { computed, watch, useTemplateRef } from "vue";
import { OdxContent } from "@/shared/components/odx-content";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import type { WikiContentFormat } from "@/shared/types/wiki";
import { renderWikiContent } from "./render";

const props = defineProps<{
  content: string;
  format: WikiContentFormat;
}>();
const emit = defineEmits<{
  toc: [items: Array<{ level: number; text: string; id: string }>];
}>();

const { t } = useTaskboltTranslation();
const odx = useTemplateRef<InstanceType<typeof OdxContent>>("odx");
const el = computed(() => odx.value?.el ?? null);
const rendered = computed(() => renderWikiContent(props.content, props.format));

watch(rendered, (value) => emit("toc", value.toc), { immediate: true });

defineExpose({ el });
</script>

<style>
/* Same font as while writing (see WikiEditor.vue). */
.wiki-content {
  --odx-editor-font: "Google Sans", Roboto, Helvetica, Arial, sans-serif;
}
</style>
