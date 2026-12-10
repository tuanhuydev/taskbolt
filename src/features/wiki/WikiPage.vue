<template>
  <div class="flex flex-col gap-4">
    <div v-if="!selectedProjectId" class="rounded-lg border bg-white p-6">
      <h2 class="text-2xl font-semibold">{{ t("wiki.title") }}</h2>
      <p class="mt-1 text-sm text-muted-foreground">{{ t("wiki.selectProjectPrompt") }}</p>
    </div>

    <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-[16rem_1fr]">
      <aside class="rounded-lg border bg-white p-3 self-start">
        <WikiTree />
      </aside>
      <section class="min-w-0 rounded-lg border bg-white p-6">
        <p v-if="!wiki.loaded.value" class="text-sm text-muted-foreground">{{ t("common.loading") }}</p>
        <router-view v-else />
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useProjectRouteSync } from "@/shared/composables/useProjectRouteSync";
import { useProjectContext } from "@/shared/composables/useProject";
import { useTaskboltTranslation } from "@/shared/composables/useShellServices";
import WikiTree from "./WikiTree.vue";
import { provideWikiContext } from "./useWiki";
import { flattenWikiTree } from "./wikiTree";

useProjectRouteSync();

const { t } = useTaskboltTranslation();
const route = useRoute();
const router = useRouter();
const { selectedProjectId } = useProjectContext();

const wiki = provideWikiContext(selectedProjectId);

// Another project's slug means nothing here: fall back to the wiki index.
watch(selectedProjectId, (_next, prev) => {
  if (prev && route.name !== "wiki") {
    router.replace({ name: "wiki", params: { projectId: selectedProjectId.value ?? undefined } });
  }
});

// Landing on the index opens the first page when the project has any.
watch(
  [() => route.name, wiki.loaded, wiki.tree],
  () => {
    if (route.name !== "wiki" || !wiki.loaded.value) return;
    const first = flattenWikiTree(wiki.tree.value)[0];
    if (first) {
      router.replace({
        name: "wiki-page",
        params: { projectId: selectedProjectId.value ?? undefined, slug: first.slug },
      });
    }
  },
  { immediate: true },
);

void wiki.reload();
</script>
