<template>
  <p v-if="loading" class="p-6 text-sm text-muted-foreground">{{ t("common.loading") }}</p>
  <p v-else-if="!page && !isNew" class="p-6 text-sm text-muted-foreground">{{ t("wiki.notFound") }}</p>

  <div v-else class="flex min-h-0 flex-1 flex-col">
    <header class="flex flex-none items-center justify-between gap-3 border-b px-4 py-2">
      <p class="min-w-0 truncate text-xs text-muted-foreground" role="status">{{ status }}</p>
      <div class="flex flex-none gap-2">
        <Button size="sm" variant="outline" @click="cancel">{{ t("wiki.cancel") }}</Button>
        <Button size="sm" :disabled="saving || !canSave" :title="t('wiki.saveHint')" @click="save()">
          {{ saving ? t("wiki.saving") : t("wiki.save") }}
        </Button>
      </div>
    </header>

    <div
      v-if="conflict"
      role="alert"
      class="flex flex-none flex-col gap-2 border-b border-destructive/40 bg-destructive/10 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <span>{{ t("wiki.conflictMessage") }}</span>
      <div class="flex flex-none gap-2">
        <Button size="sm" variant="outline" :disabled="saving" @click="discardMine">{{ t("wiki.conflictDiscard") }}</Button>
        <Button size="sm" :disabled="saving || !serverPage" @click="overwriteWithMine">{{ t("wiki.conflictOverwrite") }}</Button>
      </div>
    </div>

    <p v-if="broken" class="p-6 text-sm text-destructive" role="alert">{{ t("wiki.renderFailed") }}</p>
    <WikiEditor
      v-else
      :key="editorKey"
      ref="editor"
      v-model:title="title"
      class="flex-1"
      :document="source"
      :title-placeholder="t('wiki.untitled')"
      :autofocus="isNew"
      @change="contentRevision++"
      @error="onEditorError"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from "vue";
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from "vue-router";
import { parseOdx, type OdxDocument } from "@tuanhuydev/odx-render";
import { withPrivateBlocksOf } from "@tuanhuydev/odx-render/editor";
import { Button } from "@/shared/components/ui/button";
import { useProjectContext } from "@/shared/composables/useProject";
import { useApiClient, useTaskboltTranslation, useToast } from "@/shared/composables/useShellServices";
import {
  getWikiPageBySlug,
  updateWikiPage,
  WikiVersionConflictError,
} from "@/shared/services/wiki.service";
import { WIKI_CONTENT_MAX_LENGTH, type WikiPage } from "@/shared/types/wiki";
import WikiEditor from "./WikiEditor.vue";
import { useWikiContext } from "./useWiki";
import { NEW_PAGE_SLUG, wikiPageDocument } from "./wikiDocument";

const { t } = useTaskboltTranslation();
const route = useRoute();
const router = useRouter();
const apiClient = useApiClient();
const toast = useToast();
const wiki = useWikiContext();
const { selectedProjectId } = useProjectContext();

/** Null while writing a new page: it is created by the first save. */
const page = shallowRef<WikiPage | null>(null);
// Latest server copy, fetched after a 409; its version is what "overwrite" sends.
const serverPage = shallowRef<WikiPage | null>(null);
/** What the editor opens. Read once per `editorKey`. */
const source = shallowRef<OdxDocument | string | null>(null);
const editorKey = ref(0);
const editor = useTemplateRef<InstanceType<typeof WikiEditor>>("editor");
const title = ref("");
const loading = ref(false);
const saving = ref(false);
const conflict = ref(false);
/** The stored content cannot be opened. Saving is off, so it cannot be overwritten either. */
const broken = ref(false);

// The editor owns the content; this only counts its changes.
const contentRevision = ref(0);
const savedRevision = ref(0);

const isNew = computed(() => !page.value && route.params.slug === NEW_PAGE_SLUG);
const contentDirty = computed(() => contentRevision.value !== savedRevision.value);
const dirty = computed(() => contentDirty.value || title.value !== (page.value?.title ?? ""));
// A new page may be saved without a title (it becomes "Untitled"); an existing one keeps one.
const canSave = computed(() => !broken.value && (isNew.value || !!title.value.trim()));

const status = computed(() => {
  if (dirty.value && page.value?.contentFormat === "md" && contentDirty.value) return t("wiki.unsavedMarkdown");
  if (dirty.value) return t("wiki.unsaved");
  return isNew.value ? t("wiki.newPageHint") : "";
});

function confirmLeave(): boolean {
  return !dirty.value || window.confirm(t("wiki.unsavedConfirm"));
}

onBeforeRouteLeave(() => confirmLeave());
// Same component, different slug: reuse is a "leave" for unsaved-draft purposes.
onBeforeRouteUpdate((to, from) => {
  if (to.params.slug !== from.params.slug || to.params.projectId !== from.params.projectId) return confirmLeave();
  return true;
});

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (dirty.value) event.preventDefault();
}

function onKeydown(event: KeyboardEvent) {
  if (event.key.toLowerCase() !== "s" || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (canSave.value && dirty.value && !conflict.value) void save({ stay: true });
}

onMounted(() => {
  window.addEventListener("beforeunload", onBeforeUnload);
  window.addEventListener("keydown", onKeydown);
});
onBeforeUnmount(() => {
  window.removeEventListener("beforeunload", onBeforeUnload);
  window.removeEventListener("keydown", onKeydown);
});

/** Shows a stored page (or an empty one) in a fresh editor, dropping whatever was there. */
function open(next: WikiPage | null) {
  page.value = next;
  serverPage.value = null;
  title.value = next?.title ?? "";
  source.value = next ? wikiPageDocument(next) : null;
  conflict.value = false;
  broken.value = false;
  contentRevision.value = 0;
  savedRevision.value = 0;
  editorKey.value++;
}

function onEditorError(error: unknown) {
  console.error("Error opening wiki page in the editor:", error);
  broken.value = true;
}

// Each load gets a token; only the latest request may write state.
let loadSeq = 0;

async function load() {
  const slug = route.params.slug as string | undefined;
  const projectId = selectedProjectId.value;
  // The URL caught up with the open page (first save, rename): keep the running editor.
  if (page.value && page.value.slug === slug && page.value.projectId === projectId) return;
  const token = ++loadSeq;
  open(null);
  if (!apiClient || !slug || !projectId || slug === NEW_PAGE_SLUG) {
    loading.value = false;
    return;
  }
  loading.value = true;
  const isCurrent = () =>
    token === loadSeq && route.params.slug === slug && selectedProjectId.value === projectId;
  try {
    const result = await getWikiPageBySlug(apiClient, projectId, slug);
    if (!isCurrent()) return;
    open(result);
    // Reached through an old slug (the page was renamed): canonicalise the URL.
    if (result.slug && result.slug !== slug) followSlug(result.slug);
  } catch (error) {
    if (!isCurrent()) return;
    console.error("Error loading wiki page:", error);
    toast.error(t("wiki.loadFailed"));
  } finally {
    if (token === loadSeq) loading.value = false;
  }
}

watch(() => [route.params.slug, selectedProjectId.value], load, { immediate: true });

/** Points the edit URL at the page's current slug without touching the editor. */
function followSlug(slug: string) {
  if (slug === route.params.slug) return;
  void router.replace({ name: "wiki-page-edit", params: { ...route.params, slug } });
}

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
  if (page.value) backToView(page.value.slug);
  else void router.push({ name: "wiki", params: { projectId: selectedProjectId.value ?? undefined } });
}

/** Keeps the draft; the copy is only used by the two conflict buttons. */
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
  const latest = serverPage.value ?? null;
  if (latest) {
    open(latest);
    return;
  }
  page.value = null;
  void load();
}

function overwriteWithMine() {
  if (serverPage.value) void save({ over: serverPage.value });
}

/** The draft as .odx text. `over` is the newer version it replaces, if any. */
function serialize(over?: WikiPage): string | null {
  const mine = editor.value?.getDocument();
  if (!mine) return null;
  if (!over) return JSON.stringify(mine);
  // The editor does not show private blocks, so the author cannot have meant to undo what
  // happened to them in the newer version: take them from there.
  const theirs = wikiPageDocument(over);
  return JSON.stringify(withPrivateBlocksOf(mine, typeof theirs === "string" ? parseOdx(theirs) : theirs));
}

/**
 * `stay` keeps the editor open (Ctrl/Cmd+S); otherwise the saved page is shown.
 * Only what changed is sent, so renaming a Markdown page leaves its content as it is.
 */
async function save({ stay = false, over }: { stay?: boolean; over?: WikiPage } = {}) {
  if (!apiClient || saving.value || !canSave.value) return;
  const current = page.value;
  if (current && !dirty.value) {
    backToView(current.slug);
    return;
  }
  const revision = contentRevision.value;
  const newTitle = title.value.trim() || t("wiki.untitled");
  saving.value = true;
  try {
    const content = !current || contentDirty.value ? serialize(over) : undefined;
    if (content === null) return;
    if (content && content.length > WIKI_CONTENT_MAX_LENGTH) {
      toast.error(t("wiki.tooLarge"));
      return;
    }
    const body = content === undefined ? {} : { content, contentFormat: "odx" as const };
    const saved = current
      ? await updateWikiPage(apiClient, current.id, {
          version: over?.version ?? current.version,
          title: newTitle,
          ...body,
        })
      : await wiki.addPage({ title: newTitle, parentId: (route.query.parent as string) || null, ...body });

    page.value = saved;
    conflict.value = false;
    // Text typed while the request ran is still unsaved.
    if (title.value.trim() === newTitle || !title.value.trim()) title.value = saved.title;
    savedRevision.value = revision;
    if (current) {
      wiki.patchPage({
        id: saved.id,
        parentId: saved.parentId,
        slug: saved.slug,
        title: saved.title,
        order: saved.order,
        updatedAt: saved.updatedAt,
      });
    }
    toast.success(t("wiki.saved"));
    if (stay || dirty.value) followSlug(saved.slug);
    else backToView(saved.slug);
  } catch (error) {
    if (error instanceof WikiVersionConflictError) {
      // One feedback channel: the banner. The draft stays untouched.
      conflict.value = true;
      await fetchServerCopy();
    } else {
      console.error("Error saving wiki page:", error);
      toast.error(t(current ? "wiki.saveFailed" : "wiki.createFailed"));
    }
  } finally {
    saving.value = false;
  }
}
</script>
