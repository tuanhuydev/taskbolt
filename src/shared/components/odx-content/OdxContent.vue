<template>
  <div ref="el" :class="{ 'odx-inherit': inherit }" v-html="html" />
</template>

<script setup lang="ts">
// The HTML comes from @tuanhuydev/odx-render, which escapes text and allowlists
// URLs, so binding it with v-html is safe. Keep the template single-rooted (no
// comments) so class/attrs from the parent fall through.
import { nextTick, onMounted, watch, useTemplateRef } from "vue";
import "@tuanhuydev/odx-render/styles.css";
import { hydrateOdx } from "@tuanhuydev/odx-render/hydrate";

const props = withDefaults(
  defineProps<{
    /** Output of the odx-render HTML renderer (`renderToHtml` / `renderMarkdown`). */
    html: string;
    /** Take font size, family, color and line height from the surrounding UI. */
    inherit?: boolean;
  }>(),
  { inherit: false },
);

const el = useTemplateRef<HTMLElement>("el");

function hydrate() {
  if (!el.value || !props.html) return;
  const dark = !!el.value.closest(".dark");
  void hydrateOdx(el.value, { theme: dark ? "dark" : "default" });
}

watch(
  () => props.html,
  () => void nextTick(hydrate),
);
onMounted(hydrate);

defineExpose({ el });
</script>
