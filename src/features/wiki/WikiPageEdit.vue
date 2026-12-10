<template>
  <p v-if="loading" class="text-sm text-muted-foreground">{{ t("common.loading") }}</p>
  <p v-else-if="!page" class="text-sm text-muted-foreground">{{ t("wiki.notFound") }}</p>

  <div v-else class="flex flex-col gap-4">
    <div
      v-if="conflict"
      role="alert"
      class="flex items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm"
    >
      <span>{{ t("wiki.conflictMessage") }}</span>
      <Button size="sm" variant="outline" @click="reload">{{ t("wiki.reload") }}</Button>
    </div>

    <p v-if="readonly" class="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
      {{ t("wiki.odxReadonly") }}
    </p>

    <div>
      <label for="wiki-title" class="mb-1.5 block text-xs font-medium text-muted-foreground">
        {{ t("wiki.titleLabel") }}
      </label>
      <Input id="wiki-title" v-model="title" :placeholder="t('wiki.titlePlaceholder')" :disabled="readonly" />
    </div>

    <div v-if="!readonly" class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div>
        <p class="mb-1.5 text-xs font-medium text-muted-foreground">{{ t("wiki.contentLabel") }}</p>
        <MarkdownEditor v-model="content" />
      </div>
      <div class="min-w-0">
        <p class="mb-1.5 text-xs font-medium text-muted-foreground">{{ t("wiki.preview") }}</p>
        <div class="rounded-md border p-3">
          <WikiContent :content="content" format="md" />
        </div>
      </div>
    </div>
    <div v-else class="rounded-md border p-3">
      <WikiContent :content="page.content" :format="page.contentFormat" />
    </div>

    <div class="flex justify-end gap-2">
      <Button variant="outline" @click="cancel">{{ t("wiki.cancel") }}</Button>
      <Button v-if="!readonly" :disabled="saving || !title.trim()" @click="save">
        {{ saving ? t("wiki.saving") : t("wiki.save") }}
      </Button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import MarkdownEditor from "@/shared/components/ui/markdown-editor/MarkdownEditor.vue";
import { useProjectContext } from "@/shared/composables/useProject";
import { useApiClient, useTaskboltTranslation, useToast } from "@/shared/composables/useShellServices";
import {
  getWikiPageBySlug,
  updateWikiPage,
  WikiVersionConflictError,
} from "@/shared/services/wiki.service";
import type { WikiPage } from "@/shared/types/wiki";
import WikiContent from "./WikiContent.vue";
import { useWikiContext } from "./useWiki";

const { t } = useTaskboltTranslation();
const route = useRoute();
const router = useRouter();
const apiClient = useApiClient();
const toast = useToast();
const wiki = useWikiContext();
const { selectedProjectId } = useProjectContext();

const page = ref<WikiPage | null>(null);
const title = ref("");
const content = ref("");
const loading = ref(false);
const saving = ref(false);
const conflict = ref(false);

// .odx pages are authored in One Doc; only markdown pages are editable here.
const readonly = computed(() => page.value?.contentFormat === "odx");

async function load() {
  const slug = route.params.slug as string | undefined;
  const projectId = selectedProjectId.value;
  if (!apiClient || !slug || !projectId) return;
  loading.value = true;
  conflict.value = false;
  try {
    const result = await getWikiPageBySlug(apiClient, projectId, slug);
    if (route.params.slug !== slug) return;
    page.value = result;
    title.value = result.title;
    content.value = result.content;
  } catch (error) {
    console.error("Error loading wiki page:", error);
    page.value = null;
    toast.error(t("wiki.loadFailed"));
  } finally {
    loading.value = false;
  }
}

watch(() => [route.params.slug, selectedProjectId.value], load, { immediate: true });

function reload() {
  void load();
}

function backToView(slug: string) {
  router.push({
    name: "wiki-page",
    params: { projectId: selectedProjectId.value ?? undefined, slug },
  });
}

function cancel() {
  backToView(route.params.slug as string);
}

async function save() {
  if (!apiClient || !page.value || readonly.value) return;
  saving.value = true;
  try {
    const updated = await updateWikiPage(apiClient, page.value.id, {
      version: page.value.version,
      title: title.value.trim(),
      content: content.value,
      contentFormat: "md",
    });
    wiki.patchPage({
      id: updated.id,
      parentId: updated.parentId,
      slug: updated.slug,
      title: updated.title,
      order: updated.order,
      updatedAt: updated.updatedAt,
    });
    toast.success(t("wiki.saved"));
    backToView(updated.slug);
  } catch (error) {
    if (error instanceof WikiVersionConflictError) {
      conflict.value = true;
      toast.error(t("wiki.conflictMessage"));
    } else {
      console.error("Error saving wiki page:", error);
      toast.error(t("wiki.saveFailed"));
    }
  } finally {
    saving.value = false;
  }
}
</script>
