<template>
  <p v-if="loading" class="text-sm text-muted-foreground">{{ t("common.loading") }}</p>
  <p v-else-if="!page" class="text-sm text-muted-foreground">{{ t("wiki.notFound") }}</p>

  <article v-else class="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_14rem]">
    <div class="min-w-0">
      <header class="mb-4 flex items-start justify-between gap-3">
        <div class="min-w-0">
          <h2 class="text-2xl font-semibold break-words">{{ page.title }}</h2>
          <p class="text-xs text-muted-foreground">
            {{ t("wiki.updatedAt") }} {{ formattedUpdatedAt }}
          </p>
        </div>
        <div class="flex shrink-0 gap-2">
          <Button variant="outline" size="sm" @click="exportOdx">
            <Download />{{ t("wiki.exportOdx") }}
          </Button>
          <Button v-if="page.contentFormat === 'md'" variant="outline" size="sm" @click="goEdit">
            <Pencil />{{ t("wiki.edit") }}
          </Button>
        </div>
      </header>

      <div ref="contentRoot">
        <WikiContent :content="page.content" :format="page.contentFormat" @toc="toc = $event" />
      </div>
    </div>

    <nav v-if="toc.length" class="hidden xl:block self-start sticky top-0" :aria-label="t('wiki.onThisPage')">
      <p class="mb-2 text-xs font-semibold uppercase text-muted-foreground">{{ t("wiki.onThisPage") }}</p>
      <ul class="space-y-1 border-l pl-3 text-sm">
        <li v-for="item in toc" :key="item.id" :style="{ paddingLeft: `${(item.level - 1) * 8}px` }">
          <a
            :href="`#${item.id}`"
            class="text-muted-foreground hover:text-foreground"
            @click.prevent="scrollTo(item.id)"
          >
            {{ item.text }}
          </a>
        </li>
      </ul>
    </nav>
  </article>
</template>

<script setup lang="ts">
import { computed, ref, watch, useTemplateRef } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Download, Pencil } from "lucide-vue-next";
import { Button } from "@/shared/components/ui/button";
import { useProjectContext } from "@/shared/composables/useProject";
import { useApiClient, useTaskboltTranslation, useToast } from "@/shared/composables/useShellServices";
import { getWikiPageBySlug } from "@/shared/services/wiki.service";
import type { WikiPage } from "@/shared/types/wiki";
import WikiContent from "./WikiContent.vue";
import { downloadWikiPage } from "./exportOdx";

const { t } = useTaskboltTranslation();
const route = useRoute();
const router = useRouter();
const apiClient = useApiClient();
const toast = useToast();
const { selectedProjectId } = useProjectContext();

const page = ref<WikiPage | null>(null);
const loading = ref(false);
const toc = ref<Array<{ level: number; text: string; id: string }>>([]);
const contentRoot = useTemplateRef<HTMLElement>("contentRoot");

const formattedUpdatedAt = computed(() =>
  page.value ? new Date(page.value.updatedAt).toLocaleString() : "",
);

// Each load gets a token; only the latest request may write state.
let loadSeq = 0;

async function load() {
  const token = ++loadSeq;
  const slug = route.params.slug as string | undefined;
  const projectId = selectedProjectId.value;
  page.value = null;
  toc.value = [];
  if (!apiClient || !slug || !projectId) {
    loading.value = false;
    return;
  }
  loading.value = true;
  const isCurrent = () =>
    token === loadSeq && route.params.slug === slug && selectedProjectId.value === projectId;
  try {
    const result = await getWikiPageBySlug(apiClient, projectId, slug);
    if (!isCurrent()) return;
    page.value = result;
    // Reached through an old slug (the page was renamed): canonicalise the URL.
    if (result.slug && result.slug !== slug) {
      void router.replace({
        name: "wiki-page",
        params: { ...route.params, slug: result.slug },
      });
    }
  } catch (error) {
    if (isCurrent()) {
      console.error("Error loading wiki page:", error);
      toast.error(t("wiki.loadFailed"));
    }
  } finally {
    if (token === loadSeq) loading.value = false;
  }
}

watch(() => [route.params.slug, selectedProjectId.value], load, { immediate: true });

function exportOdx() {
  if (!page.value) return;
  try {
    downloadWikiPage(page.value);
  } catch (error) {
    console.error("Error exporting wiki page:", error);
    toast.error(t("wiki.exportFailed"));
  }
}

function goEdit() {
  router.push({
    name: "wiki-page-edit",
    params: { projectId: selectedProjectId.value ?? undefined, slug: route.params.slug as string },
  });
}

function scrollTo(id: string) {
  const target = Array.from(contentRoot.value?.querySelectorAll<HTMLElement>("[id]") ?? []).find(
    (node) => node.id === id,
  );
  if (!target) return;
  // A heading inside a collapsed section has no box to scroll to: open its sections first.
  for (let el = target.parentElement; el && el !== contentRoot.value; el = el.parentElement) {
    if (el instanceof HTMLDetailsElement) el.open = true;
  }
  target.scrollIntoView({ behavior: "smooth", block: "start" });
}
</script>
