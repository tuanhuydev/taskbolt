<template>
  <p v-if="rendered.error" class="text-sm text-destructive">{{ t("wiki.renderFailed") }}</p>
  <!-- Engine output is escaped and URL-allowlisted (see odx-render "Safety"), so v-html is safe. -->
  <div v-else ref="el" v-html="rendered.html" />
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import "@tuanhuydev/odx-render/styles.css";
import { hydrateOdx } from "@tuanhuydev/odx-render/hydrate";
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
const el = ref<HTMLElement | null>(null);
const rendered = computed(() => renderWikiContent(props.content, props.format));

function hydrate() {
  if (!el.value) return;
  const dark = !!el.value.closest(".dark");
  void hydrateOdx(el.value, { theme: dark ? "dark" : "default" });
}

watch(
  rendered,
  (value) => {
    emit("toc", value.toc);
    void nextTick(hydrate);
  },
  { immediate: true },
);
onMounted(hydrate);

defineExpose({ el });
</script>
