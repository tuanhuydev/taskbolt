<template>
  <div class="flex flex-col gap-4" :class="{ 'min-h-0 flex-1': editing }">
    <div v-if="!selectedProjectId" class="rounded-lg border bg-white p-6">
      <h2 class="text-2xl font-semibold">{{ t("wiki.title") }}</h2>
      <p class="mt-1 text-sm text-muted-foreground">{{ t("wiki.selectProjectPrompt") }}</p>
    </div>

    <!-- Writing takes the whole height, like a document window; the document scrolls inside. -->
    <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-[16rem_1fr]" :class="{ 'min-h-0 flex-1 grid-rows-1': editing }">
      <aside
        class="self-start rounded-lg border bg-white p-3"
        :class="{ 'max-h-full overflow-y-auto max-md:hidden': editing }"
      >
        <WikiTree />
      </aside>
      <section
        class="min-w-0 rounded-lg border bg-white"
        :class="editing ? 'flex min-h-0 flex-col overflow-hidden' : 'p-6'"
      >
        <router-view />
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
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
const { selectedProjectId, setSelectedProjectId } = useProjectContext();

// Seed the project from the URL synchronously so the first page-list request
// starts with the first render instead of after useProjectRouteSync's onMounted.
const routeProjectId = (route.params.projectId as string | undefined) || null;
if (routeProjectId && !selectedProjectId.value) setSelectedProjectId(routeProjectId);

const wiki = provideWikiContext(selectedProjectId);
const editing = computed(() => route.name === "wiki-page-edit");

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
