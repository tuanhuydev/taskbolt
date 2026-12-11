<template>
  <p v-if="loading" class="text-sm text-muted-foreground">{{ t("common.loading") }}</p>
  <p v-else-if="!page" class="text-sm text-muted-foreground">{{ t("wiki.notFound") }}</p>

  <div v-else class="flex flex-col gap-4">
    <div
      v-if="conflict"
      role="alert"
      class="flex flex-col gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <span>{{ t("wiki.conflictMessage") }}</span>
      <div class="flex flex-none gap-2">
        <Button size="sm" variant="outline" :disabled="saving" @click="discardMine">{{ t("wiki.conflictDiscard") }}</Button>
        <Button size="sm" :disabled="saving || !serverPage" @click="overwriteWithMine">{{ t("wiki.conflictOverwrite") }}</Button>
      </div>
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
        <MarkdownEditor v-model="content" mode="source" />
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
      <Button v-if="!readonly" :disabled="saving || !title.trim()" @click="save()">
        {{ saving ? t("wiki.saving") : t("wiki.save") }}
      </Button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from "vue-router";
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
// Latest server copy, fetched after a 409; its version is what "overwrite" sends.
const serverPage = ref<WikiPage | null>(null);
const title = ref("");
const content = ref("");
const loading = ref(false);
const saving = ref(false);
const conflict = ref(false);

// .odx pages are authored in One Doc; only markdown pages are editable here.
const readonly = computed(() => page.value?.contentFormat === "odx");

const dirty = computed(
  () => !!page.value && !readonly.value && (title.value !== page.value.title || content.value !== page.value.content),
);

function confirmLeave(): boolean {
  return !dirty.value || window.confirm(t("wiki.unsavedConfirm"));
}

onBeforeRouteLeave(() => confirmLeave());
// Same component, different slug: reuse is a "leave" for unsaved-draft purposes.
onBeforeRouteUpdate((to, from) => {
  if (to.params.slug !== from.params.slug || to.params.projectId !== from.params.projectId) return confirmLeave();
  return true;
});

// Each load gets a token; only the latest request may write state.
let loadSeq = 0;

function resetEditState() {
  page.value = null;
  serverPage.value = null;
  title.value = "";
  content.value = "";
  conflict.value = false;
}

async function load() {
  const token = ++loadSeq;
  const slug = route.params.slug as string | undefined;
  const projectId = selectedProjectId.value;
  resetEditState();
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
    title.value = result.title;
    content.value = result.content;
    // Reached through an old slug (the page was renamed): canonicalise the URL.
    if (result.slug && result.slug !== slug) {
      void router.replace({
        name: "wiki-page-edit",
        params: { ...route.params, slug: result.slug },
      });
    }
  } catch (error) {
    if (!isCurrent()) return;
    console.error("Error loading wiki page:", error);
    toast.error(t("wiki.loadFailed"));
  } finally {
    if (token === loadSeq) loading.value = false;
  }
}

watch(() => [route.params.slug, selectedProjectId.value], load, { immediate: true });

function backToView(slug: string) {
  // A rename changes the slug: the old edit URL is dead, so replace it
  // rather than leaving it in history.
  const location = {
    name: "wiki-page",
    params: { projectId: selectedProjectId.value ?? undefined, slug },
  };
  if (slug !== route.params.slug) void router.replace(location);
  else void router.push(location);
}

function cancel() {
  // The leave guard asks for confirmation when there are unsaved changes.
  backToView(route.params.slug as string);
}

/** Keeps the draft; just replaces the base page so "dirty" stays accurate. */
async function fetchServerCopy() {
  const slug = route.params.slug as string | undefined;
  const projectId = selectedProjectId.value;
  if (!apiClient || !slug || !projectId) return;
  try {
    const latest = await getWikiPageBySlug(apiClient, projectId, slug);
    if (route.params.slug === slug && conflict.value) serverPage.value = latest;
  } catch (error) {
    console.error("Error loading latest wiki page:", error);
  }
}

function discardMine() {
  const latest = serverPage.value;
  if (!latest) {
    void load();
    return;
  }
  page.value = latest;
  title.value = latest.title;
  content.value = latest.content;
  serverPage.value = null;
  conflict.value = false;
}

function overwriteWithMine() {
  if (!serverPage.value) return;
  void save(serverPage.value.version);
}

async function save(versionOverride?: number) {
  if (!apiClient || !page.value || readonly.value) return;
  saving.value = true;
  try {
    const updated = await updateWikiPage(apiClient, page.value.id, {
      version: versionOverride ?? page.value.version,
      title: title.value.trim(),
      content: content.value,
      contentFormat: "md",
    });
    // Saved: the draft now equals the server copy, so leaving isn't "unsaved".
    page.value = updated;
    title.value = updated.title;
    content.value = updated.content;
    conflict.value = false;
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
      // One feedback channel: the banner. The draft stays untouched.
      conflict.value = true;
      await fetchServerCopy();
    } else {
      console.error("Error saving wiki page:", error);
      toast.error(t("wiki.saveFailed"));
    }
  } finally {
    saving.value = false;
  }
}
</script>
