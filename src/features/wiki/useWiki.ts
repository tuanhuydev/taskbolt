import { computed, inject, provide, ref, watch, type InjectionKey, type Ref } from "vue";
import { useRouter } from "vue-router";
import { useApiClient, useTaskboltTranslation, useToast } from "@/shared/composables/useShellServices";
import {
  createWikiPage,
  deleteWikiPage,
  getWikiPages,
  moveWikiPage,
} from "@/shared/services/wiki.service";
import type { WikiPageSummary } from "@/shared/types/wiki";
import { buildWikiTree, findSiblings, flattenWikiTree, type WikiTreeNode } from "./wikiTree";

export interface WikiContext {
  pages: Ref<WikiPageSummary[]>;
  tree: Ref<WikiTreeNode[]>;
  loading: Ref<boolean>;
  loaded: Ref<boolean>;
  reload: () => Promise<void>;
  /** Creates a page (default title) and opens it in the editor. */
  createPage: (parentId: string | null) => Promise<void>;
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
  const { t } = useTaskboltTranslation();

  const pages = ref<WikiPageSummary[]>([]);
  const loading = ref(false);
  const loaded = ref(false);
  const tree = computed(() => buildWikiTree(pages.value));

  async function reload() {
    if (!apiClient || !projectId.value) {
      pages.value = [];
      loaded.value = false;
      return;
    }
    const requested = projectId.value;
    loading.value = true;
    try {
      const list = await getWikiPages(apiClient, requested);
      if (requested === projectId.value) {
        pages.value = list;
        loaded.value = true;
      }
    } catch (error) {
      console.error("Error loading wiki pages:", error);
      toast.error(t("wiki.loadFailed"));
    } finally {
      loading.value = false;
    }
  }

  async function createPage(parentId: string | null) {
    if (!apiClient || !projectId.value) return;
    try {
      const siblings = pages.value.filter((p) => (p.parentId ?? null) === parentId);
      const order = siblings.reduce((max, p) => Math.max(max, p.order + 1), 0);
      const page = await createWikiPage(apiClient, {
        projectId: projectId.value,
        title: t("wiki.untitled"),
        parentId,
        order,
      });
      await reload();
      router.push({
        name: "wiki-page-edit",
        params: { projectId: projectId.value ?? undefined, slug: page.slug },
      });
    } catch (error) {
      console.error("Error creating wiki page:", error);
      toast.error(t("wiki.createFailed"));
    }
  }

  async function removePage(id: string) {
    if (!apiClient) return;
    try {
      await deleteWikiPage(apiClient, id);
      await reload();
      const first = flattenWikiTree(tree.value)[0];
      router.push(
        first
          ? { name: "wiki-page", params: { projectId: projectId.value ?? undefined, slug: first.slug } }
          : { name: "wiki", params: { projectId: projectId.value ?? undefined } },
      );
    } catch (error) {
      console.error("Error deleting wiki page:", error);
      toast.error(t("wiki.deleteFailed"));
    }
  }

  async function moveBy(id: string, delta: -1 | 1) {
    if (!apiClient) return;
    const siblings = findSiblings(tree.value, id);
    if (!siblings) return;
    const from = siblings.findIndex((s) => s.id === id);
    const to = from + delta;
    if (to < 0 || to >= siblings.length) return;
    const reordered = [...siblings];
    [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
    try {
      // Normalise sibling orders to their index so ties/gaps can't collide.
      await Promise.all(
        reordered
          .map((node, index) => ({ node, index }))
          .filter(({ node, index }) => node.order !== index)
          .map(({ node, index }) =>
            moveWikiPage(apiClient, node.id, { parentId: node.parentId ?? null, order: index }),
          ),
      );
      await reload();
    } catch (error) {
      console.error("Error moving wiki page:", error);
      toast.error(t("wiki.moveFailed"));
    }
  }

  async function moveToTop(id: string) {
    if (!apiClient) return;
    try {
      await moveWikiPage(apiClient, id, { parentId: null, order: tree.value.length });
      await reload();
    } catch (error) {
      console.error("Error moving wiki page:", error);
      toast.error(t("wiki.moveFailed"));
    }
  }

  function patchPage(page: WikiPageSummary) {
    pages.value = pages.value.map((p) => (p.id === page.id ? { ...p, ...page } : p));
  }

  watch(projectId, () => {
    pages.value = [];
    loaded.value = false;
    void reload();
  });

  const ctx: WikiContext = { pages, tree, loading, loaded, reload, createPage, removePage, moveBy, moveToTop, patchPage };
  provide(WikiContextKey, ctx);
  return ctx;
}
