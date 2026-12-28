import { computed, inject, provide, ref, shallowRef, watch, type InjectionKey, type Ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useApiClient, useTaskboltTranslation, useToast } from "@/shared/composables/useShellServices";
import {
  createWikiPage,
  deleteWikiPage,
  getWikiPages,
  moveWikiPage,
} from "@/shared/services/wiki.service";
import type { CreateWikiPagePayload, WikiPage, WikiPageSummary } from "@/shared/types/wiki";
import { NEW_PAGE_SLUG } from "./wikiDocument";
import { buildWikiTree, findSiblings, flattenWikiTree, type WikiTreeNode } from "./wikiTree";

export interface WikiContext {
  pages: Ref<WikiPageSummary[]>;
  tree: Ref<WikiTreeNode[]>;
  loading: Ref<boolean>;
  loaded: Ref<boolean>;
  /** True when the last page-list load failed; cleared by the next success. */
  error: Ref<boolean>;
  /** True while a mutation (create/delete/move) is in flight; tree actions disable. */
  busy: Ref<boolean>;
  reload: () => Promise<void>;
  /** Opens the editor on an empty page. Nothing is stored until it is saved. */
  createPage: (parentId: string | null) => void;
  /** Stores a new page as the last of its siblings and refreshes the list. Throws on failure. */
  addPage: (page: Pick<CreateWikiPagePayload, "title" | "content" | "contentFormat"> & { parentId: string | null }) => Promise<WikiPage>;
  removePage: (id: string) => Promise<void>;
  moveBy: (id: string, delta: -1 | 1) => Promise<void>;
  moveToTop: (id: string) => Promise<void>;
  /** Patches the local summary list after an edit so the tree stays fresh. */
  patchPage: (page: WikiPageSummary) => void;
}

export const WikiContextKey: InjectionKey<WikiContext> = Symbol("WikiContext");

export function useWikiContext(): WikiContext {
  const ctx = inject(WikiContextKey);
  if (!ctx) throw new Error("useWikiContext must be used within WikiPage");
  return ctx;
}

/** Provides the wiki page list + mutations to the nested wiki views. */
export function provideWikiContext(projectId: Ref<string | null>): WikiContext {
  const apiClient = useApiClient();
  const toast = useToast();
  const router = useRouter();
  const route = useRoute();
  const { t } = useTaskboltTranslation();

  const pages = shallowRef<WikiPageSummary[]>([]);
  const loading = ref(false);
  const loaded = ref(false);
  const error = ref(false);
  const busy = ref(false);
  const tree = computed(() => buildWikiTree(pages.value));

  // Only the latest reload may write state (older ones were superseded).
  let reloadSeq = 0;

  async function reload() {
    const token = ++reloadSeq;
    if (!apiClient || !projectId.value) {
      pages.value = [];
      loaded.value = false;
      error.value = false;
      loading.value = false;
      return;
    }
    const requested = projectId.value;
    loading.value = true;
    try {
      const list = await getWikiPages(apiClient, requested);
      if (token === reloadSeq && requested === projectId.value) {
        pages.value = list;
        loaded.value = true;
        error.value = false;
      }
    } catch (err) {
      if (token === reloadSeq) {
        console.error("Error loading wiki pages:", err);
        error.value = true;
        toast.error(t("wiki.loadFailed"));
      }
    } finally {
      if (token === reloadSeq) loading.value = false;
    }
  }

  /** Runs one mutation at a time; extra calls while busy are dropped. */
  async function exclusive(fn: () => Promise<void>) {
    if (busy.value) return;
    busy.value = true;
    try {
      await fn();
    } finally {
      busy.value = false;
    }
  }

  function createPage(parentId: string | null) {
    void router.push({
      name: "wiki-page-edit",
      params: { projectId: projectId.value ?? undefined, slug: NEW_PAGE_SLUG },
      query: parentId ? { parent: parentId } : {},
    });
  }

  const addPage: WikiContext["addPage"] = async (page) => {
    if (!apiClient || !projectId.value) throw new Error("No project selected");
    const siblings = pages.value.filter((p) => (p.parentId ?? null) === page.parentId);
    const order = siblings.reduce((max, p) => Math.max(max, p.order + 1), 0);
    const created = await createWikiPage(apiClient, { ...page, projectId: projectId.value, order });
    await reload();
    return created;
  };

  /** True when `id` is the page open in the router, or one of its ancestors. */
  function isOpenOrAncestorOfOpen(id: string): boolean {
    const slug = route.params.slug as string | undefined;
    if (!slug) return false;
    const byId = new Map(pages.value.map((p) => [p.id, p]));
    let cursor = pages.value.find((p) => p.slug === slug);
    const seen = new Set<string>();
    while (cursor && !seen.has(cursor.id)) {
      if (cursor.id === id) return true;
      seen.add(cursor.id);
      cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
    }
    return false;
  }

  async function removePage(id: string) {
    if (!apiClient) return;
    await exclusive(async () => {
      try {
        const redirect = isOpenOrAncestorOfOpen(id);
        await deleteWikiPage(apiClient, id);
        await reload();
        if (!redirect) return;
        const first = flattenWikiTree(tree.value)[0];
        router.push(
          first
            ? { name: "wiki-page", params: { projectId: projectId.value ?? undefined, slug: first.slug } }
            : { name: "wiki", params: { projectId: projectId.value ?? undefined } },
        );
      } catch (err) {
        console.error("Error deleting wiki page:", err);
        toast.error(t("wiki.deleteFailed"));
      }
    });
  }

  async function moveBy(id: string, delta: -1 | 1) {
    if (!apiClient) return;
    await exclusive(async () => {
      const siblings = findSiblings(tree.value, id);
      if (!siblings) return;
      const from = siblings.findIndex((s) => s.id === id);
      const to = from + delta;
      if (to < 0 || to >= siblings.length) return;
      const reordered = [...siblings];
      [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
      try {
        // Normalise sibling orders to their index so ties/gaps can't collide.
        // Sequential on purpose: parallel PATCHes can interleave on the server.
        for (const [index, node] of reordered.entries()) {
          if (node.order === index) continue;
          await moveWikiPage(apiClient, node.id, { parentId: node.parentId ?? null, order: index });
        }
        await reload();
      } catch (err) {
        console.error("Error moving wiki page:", err);
        toast.error(t("wiki.moveFailed"));
        await reload();
      }
    });
  }

  async function moveToTop(id: string) {
    if (!apiClient) return;
    await exclusive(async () => {
      try {
        await moveWikiPage(apiClient, id, { parentId: null, order: tree.value.length });
        await reload();
      } catch (err) {
        console.error("Error moving wiki page:", err);
        toast.error(t("wiki.moveFailed"));
      }
    });
  }

  function patchPage(page: WikiPageSummary) {
    pages.value = pages.value.map((p) => (p.id === page.id ? { ...p, ...page } : p));
  }

  watch(projectId, () => {
    pages.value = [];
    loaded.value = false;
    error.value = false;
    void reload();
  });

  const ctx: WikiContext = { pages, tree, loading, loaded, error, busy, reload, createPage, addPage, removePage, moveBy, moveToTop, patchPage };
  provide(WikiContextKey, ctx);
  return ctx;
}
